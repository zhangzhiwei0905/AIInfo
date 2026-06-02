# Source Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a diagnostic-first Source Center that lets AI Radar users understand fetch failures, edit source configuration, test sources, and add recommended AI information sources.

**Architecture:** Add focused source utilities under `src/features/sources`, improve fetchers to produce structured diagnostics encoded in existing `lastError`, add source template/test APIs, then upgrade `src/app/sources/page.tsx` to use the new data. Preserve the existing `Source` table shape and keep custom web crawlers out of the first version.

**Tech Stack:** Next.js App Router route handlers, Prisma 7 with PostgreSQL, Vitest, TypeScript, React client components, existing Phosphor icon set.

---

## File Structure

Create:

- `src/features/sources/diagnostics.ts`: diagnostic error type, helpers for wrapping unknown errors, encoding/decoding `lastError`, and source-specific guidance text.
- `src/features/sources/diagnostics.test.ts`: unit tests for diagnostic classification and formatting.
- `src/features/sources/templates.ts`: recommended source template data and helpers.
- `src/features/sources/templates.test.ts`: template uniqueness and shape tests.
- `src/features/sources/schema.ts`: reusable Zod schemas and type-specific normalization for source create/patch/test payloads.
- `src/features/sources/schema.test.ts`: schema tests for RSS, Reddit, GitHub Trending, and template creation.
- `src/features/sources/test-source.ts`: shared service for testing saved/unsaved sources without persisting items.
- `src/features/sources/test-source.test.ts`: service tests using mocked fetchers.
- `src/app/api/source-templates/route.ts`: template list API.
- `src/app/api/source-templates/route.test.ts`: template API tests.
- `src/app/api/sources/test/route.ts`: unsaved source test API.
- `src/app/api/sources/test/route.test.ts`: unsaved source test API tests.
- `src/app/api/sources/[id]/test/route.ts`: saved source test API.
- `src/app/api/sources/[id]/test/route.test.ts`: saved source test API tests.

Modify:

- `src/features/fetchers/rss.ts`: add HTTP checks, User-Agent, feed-shape guard, and `EMPTY` diagnostics.
- `src/features/fetchers/rss.test.ts`: add fetcher behavior tests beyond pure parser tests.
- `src/features/fetchers/reddit.ts`: add HTTP checks and source config validation.
- `src/features/fetchers/reddit.test.ts`: add HTTP/config failure tests.
- `src/features/fetchers/github-trending.ts`: add HTTP and empty-result diagnostics.
- `src/features/fetchers/github-trending.test.ts`: add HTTP/empty-result tests.
- `src/features/fetchers/hackernews.ts`: add HTTP checks around HN API calls.
- `src/features/fetchers/hackernews.test.ts`: add API failure tests.
- `src/features/pipeline/fetch-stage.ts`: encode diagnostics before storing `lastError`.
- `src/features/pipeline/fetch-stage.test.ts`: assert categorized `lastError`.
- `src/app/api/sources/route.ts`: support `config` and `templateKey` creation.
- `src/app/api/sources/route.test.ts`: add template/custom config tests.
- `src/app/api/sources/[id]/route.ts`: support config patching.
- `src/app/api/sources/[id]/route.test.ts`: add config patch validation.
- `src/app/sources/page.tsx`: redesign into Source Center with diagnostics, grouped lists, edit form, template panel, and test actions.
- `prisma/seed.ts`: seed source config metadata and avoid known-bad default enablement where needed.
- `README.md`: document source center usage and third-party feed URL strategy.

---

## Task 1: Source Diagnostics Utilities

**Files:**

- Create: `src/features/sources/diagnostics.ts`
- Create: `src/features/sources/diagnostics.test.ts`

- [ ] **Step 1: Write diagnostic utility tests**

Create `src/features/sources/diagnostics.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import {
  DiagnosticError,
  diagnosticFromUnknown,
  encodeDiagnostic,
  parseDiagnostic,
  suggestionForDiagnostic,
} from './diagnostics'

describe('source diagnostics', () => {
  it('encodes and parses diagnostic text', () => {
    const text = encodeDiagnostic({ code: 'HTTP', message: 'HTTP 403 Forbidden', rawError: 'Forbidden' })
    expect(text).toBe('[HTTP] HTTP 403 Forbidden\nForbidden')
    expect(parseDiagnostic(text)).toEqual({
      code: 'HTTP',
      message: 'HTTP 403 Forbidden',
      rawError: 'Forbidden',
    })
  })

  it('parses legacy errors as NETWORK diagnostics', () => {
    expect(parseDiagnostic('fetch failed')).toEqual({
      code: 'NETWORK',
      message: 'fetch failed',
      rawError: 'fetch failed',
    })
  })

  it('keeps DiagnosticError code and message', () => {
    const err = new DiagnosticError('PARSE', 'Invalid RSS', 'Attribute without value')
    expect(diagnosticFromUnknown(err)).toEqual({
      code: 'PARSE',
      message: 'Invalid RSS',
      rawError: 'Attribute without value',
    })
  })

  it('classifies AbortError as NETWORK', () => {
    const err = new DOMException('The operation was aborted', 'AbortError')
    expect(diagnosticFromUnknown(err).code).toBe('NETWORK')
  })

  it('provides actionable suggestions', () => {
    expect(suggestionForDiagnostic('CONFIG')).toContain('补全')
    expect(suggestionForDiagnostic('PARSE')).toContain('RSS')
  })
})
```

- [ ] **Step 2: Run diagnostic tests and confirm they fail**

Run:

```bash
npm test -- src/features/sources/diagnostics.test.ts
```

Expected: FAIL because `src/features/sources/diagnostics.ts` does not exist.

- [ ] **Step 3: Implement diagnostics utility**

Create `src/features/sources/diagnostics.ts`:

```ts
export type DiagnosticCode = 'NETWORK' | 'HTTP' | 'PARSE' | 'EMPTY' | 'CONFIG'

export interface SourceDiagnostic {
  code: DiagnosticCode
  message: string
  rawError?: string
}

export class DiagnosticError extends Error {
  constructor(
    public readonly code: DiagnosticCode,
    message: string,
    public readonly rawError?: string,
  ) {
    super(message)
    this.name = 'DiagnosticError'
  }
}

const PREFIX_RE = /^\[(NETWORK|HTTP|PARSE|EMPTY|CONFIG)\]\s*(.*)$/s

export function encodeDiagnostic(diagnostic: SourceDiagnostic): string {
  const firstLine = `[${diagnostic.code}] ${diagnostic.message}`
  return diagnostic.rawError ? `${firstLine}\n${diagnostic.rawError}` : firstLine
}

export function parseDiagnostic(value: string | null | undefined): SourceDiagnostic | null {
  if (!value) return null
  const match = value.match(PREFIX_RE)
  if (!match) {
    return { code: 'NETWORK', message: value, rawError: value }
  }
  const [, code, rest] = match
  const [message, ...raw] = rest.split('\n')
  return {
    code: code as DiagnosticCode,
    message: message || value,
    rawError: raw.length ? raw.join('\n') : undefined,
  }
}

export function diagnosticFromUnknown(err: unknown): SourceDiagnostic {
  if (err instanceof DiagnosticError) {
    return { code: err.code, message: err.message, rawError: err.rawError }
  }
  if (err instanceof DOMException && err.name === 'AbortError') {
    return { code: 'NETWORK', message: 'Request timed out', rawError: err.message }
  }
  if (err instanceof Error) {
    return { code: 'NETWORK', message: err.message, rawError: err.stack ?? err.message }
  }
  return { code: 'NETWORK', message: String(err), rawError: String(err) }
}

export function suggestionForDiagnostic(code: DiagnosticCode): string {
  switch (code) {
    case 'NETWORK':
      return '检查本地网络、代理或目标站访问限制，也可以更换 Feed 地址。'
    case 'HTTP':
      return '检查 HTTP 状态码；如果是 403/404，建议替换 Feed 地址或禁用该来源。'
    case 'PARSE':
      return '该地址返回内容无法按 RSS/Atom/JSON 解析，建议替换为标准 RSS 地址。'
    case 'EMPTY':
      return '抓取成功但没有解析到条目，确认地址是 Feed，或检查筛选条件是否过窄。'
    case 'CONFIG':
      return '补全该来源需要的 URL 或配置字段后再测试抓取。'
  }
}
```

- [ ] **Step 4: Run diagnostic tests and confirm pass**

Run:

```bash
npm test -- src/features/sources/diagnostics.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit diagnostics utility**

```bash
git add src/features/sources/diagnostics.ts src/features/sources/diagnostics.test.ts
git commit -m "Classify source fetch failures for repair guidance" \
  -m "Constraint: Preserve the existing Source table by encoding diagnostic codes in lastError text." \
  -m "Confidence: high" \
  -m "Scope-risk: narrow" \
  -m "Tested: npm test -- src/features/sources/diagnostics.test.ts"
```

---

## Task 2: Source Templates and Schemas

**Files:**

- Create: `src/features/sources/templates.ts`
- Create: `src/features/sources/templates.test.ts`
- Create: `src/features/sources/schema.ts`
- Create: `src/features/sources/schema.test.ts`

- [ ] **Step 1: Write template tests**

Create `src/features/sources/templates.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { SOURCE_TEMPLATES, createSourceDataFromTemplate, getTemplateByKey } from './templates'

describe('SOURCE_TEMPLATES', () => {
  it('has unique keys', () => {
    const keys = SOURCE_TEMPLATES.map((t) => t.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('includes balanced core English and Chinese sources', () => {
    const core = SOURCE_TEMPLATES.filter((t) => t.tier === 'CORE')
    expect(core.some((t) => t.language === 'en')).toBe(true)
    expect(core.some((t) => t.language === 'zh')).toBe(true)
  })

  it('keeps community sources in explore tier', () => {
    const community = SOURCE_TEMPLATES.filter((t) => t.channel === 'COMMUNITY')
    expect(community.length).toBeGreaterThan(0)
    expect(community.every((t) => t.tier === 'EXPLORE')).toBe(true)
  })

  it('creates source data from an RSS template', () => {
    const data = createSourceDataFromTemplate('google-ai-blog')
    expect(data).toMatchObject({
      type: 'RSS',
      name: 'Google AI Blog',
      url: 'https://blog.google/technology/ai/rss/',
      enabled: true,
    })
    expect(data.config).toMatchObject({ tier: 'CORE', channel: 'OFFICIAL', templateKey: 'google-ai-blog' })
  })

  it('throws for unknown template keys', () => {
    expect(() => getTemplateByKey('missing')).toThrow('Unknown source template')
  })
})
```

- [ ] **Step 2: Write schema tests**

Create `src/features/sources/schema.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { createSourceSchema, patchSourceSchema, testSourceSchema } from './schema'

describe('source schemas', () => {
  it('accepts custom RSS source with URL', () => {
    const result = createSourceSchema.safeParse({
      type: 'RSS',
      name: 'Example',
      url: 'https://example.com/feed.xml',
      config: { tier: 'CORE', language: 'en' },
    })
    expect(result.success).toBe(true)
  })

  it('rejects RSS source without URL', () => {
    const result = createSourceSchema.safeParse({ type: 'RSS', name: 'Broken' })
    expect(result.success).toBe(false)
  })

  it('accepts template creation', () => {
    expect(createSourceSchema.safeParse({ templateKey: 'google-ai-blog' }).success).toBe(true)
  })

  it('accepts Reddit config', () => {
    const result = createSourceSchema.safeParse({
      type: 'REDDIT',
      name: 'r/LocalLLaMA',
      config: { subreddit: 'LocalLLaMA', tier: 'EXPLORE' },
    })
    expect(result.success).toBe(true)
  })

  it('allows patching config and nullable URL', () => {
    const result = patchSourceSchema.safeParse({
      url: null,
      config: { githubLanguage: 'typescript', tier: 'EXPLORE' },
    })
    expect(result.success).toBe(true)
  })

  it('accepts unsaved test payload', () => {
    expect(testSourceSchema.safeParse({
      type: 'RSS',
      name: 'Test',
      url: 'https://example.com/feed.xml',
    }).success).toBe(true)
  })
})
```

- [ ] **Step 3: Run template/schema tests and confirm they fail**

Run:

```bash
npm test -- src/features/sources/templates.test.ts src/features/sources/schema.test.ts
```

Expected: FAIL because modules do not exist.

- [ ] **Step 4: Implement templates**

Create `src/features/sources/templates.ts`:

```ts
import type { Prisma } from '@prisma/client'

export type SourceTier = 'CORE' | 'EXPLORE'
export type SourceChannel = 'OFFICIAL' | 'THIRD_PARTY' | 'API' | 'COMMUNITY'
export type SourceLanguage = 'zh' | 'en' | 'mixed'
export type SourceCategory = 'company' | 'media' | 'research' | 'open_source' | 'community'
export type SourceTemplateType = 'RSS' | 'HACKERNEWS' | 'REDDIT' | 'GITHUB_TRENDING'

export interface SourceTemplate {
  key: string
  name: string
  tier: SourceTier
  type: SourceTemplateType
  channel: SourceChannel
  language: SourceLanguage
  category: SourceCategory
  url?: string
  urlTemplate?: string
  requiresUrl?: boolean
  enabledByDefault: boolean
  description: string
  config?: Record<string, unknown>
}

export const SOURCE_TEMPLATES: SourceTemplate[] = [
  {
    key: 'google-ai-blog',
    name: 'Google AI Blog',
    tier: 'CORE',
    type: 'RSS',
    channel: 'OFFICIAL',
    language: 'en',
    category: 'company',
    url: 'https://blog.google/technology/ai/rss/',
    enabledByDefault: true,
    description: 'Google AI announcements and technical updates.',
  },
  {
    key: 'hugging-face-blog',
    name: 'Hugging Face Blog',
    tier: 'CORE',
    type: 'RSS',
    channel: 'OFFICIAL',
    language: 'en',
    category: 'open_source',
    url: 'https://huggingface.co/blog/feed.xml',
    enabledByDefault: true,
    description: 'Open-source AI ecosystem updates from Hugging Face.',
  },
  {
    key: 'qbitai',
    name: '量子位',
    tier: 'CORE',
    type: 'RSS',
    channel: 'THIRD_PARTY',
    language: 'zh',
    category: 'media',
    requiresUrl: true,
    urlTemplate: 'https://rsshub.app/qbitai',
    enabledByDefault: false,
    description: '中文 AI 资讯核心媒体；如无官方 RSS，可配置 RSSHub/第三方 Feed 地址。',
  },
  {
    key: 'jiqizhixin',
    name: '机器之心',
    tier: 'CORE',
    type: 'RSS',
    channel: 'THIRD_PARTY',
    language: 'zh',
    category: 'media',
    requiresUrl: true,
    enabledByDefault: false,
    description: '中文 AI 技术与产业资讯；需配置可用 RSS/第三方 Feed 地址。',
  },
  {
    key: 'xinzhiyuan',
    name: '新智元',
    tier: 'CORE',
    type: 'RSS',
    channel: 'THIRD_PARTY',
    language: 'zh',
    category: 'media',
    requiresUrl: true,
    enabledByDefault: false,
    description: '中文 AI 新闻和前沿资讯；需配置可用 RSS/第三方 Feed 地址。',
  },
  {
    key: 'hacker-news-ai',
    name: 'Hacker News',
    tier: 'EXPLORE',
    type: 'HACKERNEWS',
    channel: 'COMMUNITY',
    language: 'en',
    category: 'community',
    enabledByDefault: true,
    description: 'Hacker News top stories filtered by AI-related keywords.',
  },
  {
    key: 'github-trending',
    name: 'GitHub Trending',
    tier: 'EXPLORE',
    type: 'GITHUB_TRENDING',
    channel: 'COMMUNITY',
    language: 'mixed',
    category: 'open_source',
    enabledByDefault: false,
    description: 'Open-source project trends; may be sensitive to GitHub page changes.',
  },
  {
    key: 'reddit-local-llama',
    name: 'r/LocalLLaMA',
    tier: 'EXPLORE',
    type: 'REDDIT',
    channel: 'COMMUNITY',
    language: 'en',
    category: 'community',
    enabledByDefault: false,
    description: 'Community discussions around local LLMs.',
    config: { subreddit: 'LocalLLaMA' },
  },
]

export function getTemplateByKey(key: string): SourceTemplate {
  const template = SOURCE_TEMPLATES.find((item) => item.key === key)
  if (!template) throw new Error(`Unknown source template: ${key}`)
  return template
}

export function createSourceDataFromTemplate(key: string): Prisma.SourceCreateInput {
  const template = getTemplateByKey(key)
  const config = {
    tier: template.tier,
    channel: template.channel,
    language: template.language,
    category: template.category,
    templateKey: template.key,
    ...(template.config ?? {}),
  }
  return {
    type: template.type,
    name: template.name,
    url: template.url ?? null,
    enabled: template.enabledByDefault && !template.requiresUrl,
    config,
  }
}
```

- [ ] **Step 5: Implement schemas**

Create `src/features/sources/schema.ts`:

```ts
import { z } from 'zod'

export const sourceConfigSchema = z.object({
  tier: z.enum(['CORE', 'EXPLORE']).optional(),
  channel: z.enum(['OFFICIAL', 'THIRD_PARTY', 'API', 'COMMUNITY']).optional(),
  language: z.enum(['zh', 'en', 'mixed']).optional(),
  category: z.enum(['company', 'media', 'research', 'open_source', 'community']).optional(),
  templateKey: z.string().min(1).optional(),
  subreddit: z.string().min(1).optional(),
  githubLanguage: z.string().min(1).optional(),
  notes: z.string().optional(),
}).passthrough()

const customCreateSchema = z.object({
  type: z.enum(['RSS', 'GITHUB_TRENDING', 'HACKERNEWS', 'REDDIT']),
  name: z.string().min(1),
  url: z.string().url().optional().nullable(),
  config: sourceConfigSchema.optional(),
  enabled: z.boolean().optional(),
}).superRefine((value, ctx) => {
  if (value.type === 'RSS' && !value.url) {
    ctx.addIssue({ code: 'custom', path: ['url'], message: 'RSS sources require a URL' })
  }
})

const templateCreateSchema = z.object({
  templateKey: z.string().min(1),
  url: z.string().url().optional().nullable(),
  enabled: z.boolean().optional(),
})

export const createSourceSchema = z.union([templateCreateSchema, customCreateSchema])

export const patchSourceSchema = z.object({
  name: z.string().min(1).optional(),
  url: z.string().url().nullable().optional(),
  enabled: z.boolean().optional(),
  config: sourceConfigSchema.optional(),
})

export const testSourceSchema = customCreateSchema
```

- [ ] **Step 6: Run template/schema tests and confirm pass**

Run:

```bash
npm test -- src/features/sources/templates.test.ts src/features/sources/schema.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit templates and schemas**

```bash
git add src/features/sources/templates.ts src/features/sources/templates.test.ts src/features/sources/schema.ts src/features/sources/schema.test.ts
git commit -m "Define source templates for balanced AI coverage" \
  -m "Constraint: Third-party Chinese feeds are configurable rather than scraped." \
  -m "Confidence: medium" \
  -m "Scope-risk: narrow" \
  -m "Tested: npm test -- src/features/sources/templates.test.ts src/features/sources/schema.test.ts"
```

---

## Task 3: Fetcher Diagnostics

**Files:**

- Modify: `src/features/fetchers/rss.ts`
- Modify: `src/features/fetchers/rss.test.ts`
- Modify: `src/features/fetchers/reddit.ts`
- Modify: `src/features/fetchers/reddit.test.ts`
- Modify: `src/features/fetchers/github-trending.ts`
- Modify: `src/features/fetchers/github-trending.test.ts`
- Modify: `src/features/fetchers/hackernews.ts`
- Modify: `src/features/fetchers/hackernews.test.ts`

- [ ] **Step 1: Add RSS fetcher tests**

Append to `src/features/fetchers/rss.test.ts`:

```ts
import { afterEach, vi } from 'vitest'
import { DiagnosticError } from '@/features/sources/diagnostics'
import { rssFetcher } from './rss'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('rssFetcher', () => {
  it('throws CONFIG when URL is missing', async () => {
    await expect(rssFetcher.fetch({ url: null } as never)).rejects.toMatchObject({
      code: 'CONFIG',
      message: 'RSS source is missing URL',
    })
  })

  it('throws HTTP when response is not ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      text: vi.fn().mockResolvedValue('blocked'),
    }))
    await expect(rssFetcher.fetch({ url: 'https://example.com/feed' } as never)).rejects.toBeInstanceOf(DiagnosticError)
    await expect(rssFetcher.fetch({ url: 'https://example.com/feed' } as never)).rejects.toMatchObject({
      code: 'HTTP',
    })
  })

  it('throws PARSE when URL returns HTML', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      text: vi.fn().mockResolvedValue('<html><body>not rss</body></html>'),
    }))
    await expect(rssFetcher.fetch({ url: 'https://example.com/page' } as never)).rejects.toMatchObject({
      code: 'PARSE',
    })
  })

  it('throws EMPTY when feed has no items', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      text: vi.fn().mockResolvedValue('<rss><channel><title>Empty</title></channel></rss>'),
    }))
    await expect(rssFetcher.fetch({ url: 'https://example.com/feed' } as never)).rejects.toMatchObject({
      code: 'EMPTY',
    })
  })
})
```

- [ ] **Step 2: Add Reddit/GitHub/HN failure tests**

Add tests in the matching files using `vi.stubGlobal('fetch', ...)`:

```ts
it('throws HTTP when API response is not ok', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: false,
    status: 429,
    statusText: 'Too Many Requests',
    text: vi.fn().mockResolvedValue('rate limited'),
  }))
  await expect(fetcher.fetch(source as never)).rejects.toMatchObject({ code: 'HTTP' })
})
```

For `github-trending.test.ts`, add an empty page test:

```ts
it('throws EMPTY when trending page has no repositories', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    text: vi.fn().mockResolvedValue('<html></html>'),
  }))
  await expect(githubTrendingFetcher.fetch({ config: null } as never)).rejects.toMatchObject({ code: 'EMPTY' })
})
```

- [ ] **Step 3: Run fetcher tests and confirm fail**

Run:

```bash
npm test -- src/features/fetchers/rss.test.ts src/features/fetchers/reddit.test.ts src/features/fetchers/github-trending.test.ts src/features/fetchers/hackernews.test.ts
```

Expected: FAIL because fetchers still lack diagnostic behavior.

- [ ] **Step 4: Update RSS fetcher**

In `src/features/fetchers/rss.ts`, import diagnostics and update `rssFetcher.fetch`:

```ts
import { DiagnosticError } from '@/features/sources/diagnostics'

const USER_AGENT = 'AI-Radar/0.1 (+https://localhost)'

function looksLikeHtml(value: string): boolean {
  return /^\s*<!doctype html/i.test(value) || /^\s*<html[\s>]/i.test(value)
}

export const rssFetcher: Fetcher = {
  async fetch(source: Source): Promise<RawItem[]> {
    if (!source.url) throw new DiagnosticError('CONFIG', 'RSS source is missing URL')
    const res = await fetch(source.url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8' },
      signal: AbortSignal.timeout(20_000),
    })
    const xml = await res.text()
    if (!res.ok) {
      throw new DiagnosticError('HTTP', `HTTP ${res.status} ${res.statusText}`, xml.slice(0, 300))
    }
    if (looksLikeHtml(xml)) {
      throw new DiagnosticError('PARSE', 'URL returned HTML instead of RSS/Atom', xml.slice(0, 300))
    }
    try {
      const items = await parseRssFeed(xml)
      if (items.length === 0) throw new DiagnosticError('EMPTY', 'No items parsed from feed')
      return items
    } catch (err) {
      if (err instanceof DiagnosticError) throw err
      const message = err instanceof Error ? err.message : String(err)
      throw new DiagnosticError('PARSE', message, message)
    }
  },
}
```

- [ ] **Step 5: Update Reddit fetcher**

In `src/features/fetchers/reddit.ts`, import `DiagnosticError`, require subreddit from config or default, check `res.ok`, and wrap malformed JSON as `PARSE`.

Use this core branch:

```ts
if (!res.ok) {
  throw new DiagnosticError('HTTP', `Reddit r/${sub} returned HTTP ${res.status} ${res.statusText}`)
}
```

- [ ] **Step 6: Update GitHub Trending fetcher**

In `src/features/fetchers/github-trending.ts`, check `res.ok`, then throw `EMPTY` if `parseTrendingHtml(html)` returns an empty array.

- [ ] **Step 7: Update Hacker News fetcher**

In `src/features/fetchers/hackernews.ts`, check `topRes.ok` and each item response `ok`. Failed item responses can be ignored inside `Promise.allSettled`, but top stories failure should throw `HTTP`.

- [ ] **Step 8: Run fetcher tests and confirm pass**

Run:

```bash
npm test -- src/features/fetchers/rss.test.ts src/features/fetchers/reddit.test.ts src/features/fetchers/github-trending.test.ts src/features/fetchers/hackernews.test.ts
```

Expected: PASS.

- [ ] **Step 9: Commit fetcher diagnostics**

```bash
git add src/features/fetchers/rss.ts src/features/fetchers/rss.test.ts src/features/fetchers/reddit.ts src/features/fetchers/reddit.test.ts src/features/fetchers/github-trending.ts src/features/fetchers/github-trending.test.ts src/features/fetchers/hackernews.ts src/features/fetchers/hackernews.test.ts
git commit -m "Explain source fetch failures at the fetcher boundary" \
  -m "Constraint: Preserve existing fetcher registry and source types." \
  -m "Confidence: medium" \
  -m "Scope-risk: moderate" \
  -m "Tested: npm test -- src/features/fetchers/rss.test.ts src/features/fetchers/reddit.test.ts src/features/fetchers/github-trending.test.ts src/features/fetchers/hackernews.test.ts"
```

---

## Task 4: Pipeline Storage and Source Test Service

**Files:**

- Modify: `src/features/pipeline/fetch-stage.ts`
- Modify: `src/features/pipeline/fetch-stage.test.ts`
- Create: `src/features/sources/test-source.ts`
- Create: `src/features/sources/test-source.test.ts`

- [ ] **Step 1: Update pipeline tests for encoded diagnostics**

In `src/features/pipeline/fetch-stage.test.ts`, update the failure assertion:

```ts
expect(updated?.lastError).toContain('[NETWORK]')
expect(updated?.lastError).toContain('network error')
```

Add a diagnostic error case:

```ts
it('preserves diagnostic error codes on failure', async () => {
  const source = await db.source.create({
    data: { type: 'RSS', name: 'Bad Source', url: 'https://example.com/feed' },
  })
  const getFetcher = vi.fn().mockReturnValue({
    fetch: vi.fn().mockRejectedValue(new DiagnosticError('PARSE', 'Invalid feed')),
  })

  await runFetchStage([source], { getFetcher })

  const updated = await db.source.findUnique({ where: { id: source.id } })
  expect(updated?.lastError).toBe('[PARSE] Invalid feed')
})
```

Import `DiagnosticError`.

- [ ] **Step 2: Run fetch-stage tests and confirm fail**

Run:

```bash
npm test -- src/features/pipeline/fetch-stage.test.ts
```

Expected: FAIL because `fetch-stage.ts` stores raw error text.

- [ ] **Step 3: Encode diagnostics in fetch stage**

Modify `src/features/pipeline/fetch-stage.ts` catch branch:

```ts
import { diagnosticFromUnknown, encodeDiagnostic } from '@/features/sources/diagnostics'

// inside catch
const diagnostic = diagnosticFromUnknown(err)
await db.source.update({
  where: { id: source.id },
  data: { lastError: encodeDiagnostic(diagnostic) },
})
```

- [ ] **Step 4: Run fetch-stage tests and confirm pass**

Run:

```bash
npm test -- src/features/pipeline/fetch-stage.test.ts
```

Expected: PASS.

- [ ] **Step 5: Write source test service tests**

Create `src/features/sources/test-source.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest'
import { DiagnosticError } from './diagnostics'
import { testSource } from './test-source'

describe('testSource', () => {
  it('returns samples without persisting items', async () => {
    const fetcher = { fetch: vi.fn().mockResolvedValue([
      { title: 'First', url: 'https://example.com/1' },
      { title: 'Second', url: 'https://example.com/2' },
      { title: 'Third', url: 'https://example.com/3' },
      { title: 'Fourth', url: 'https://example.com/4' },
    ]) }
    const result = await testSource(
      { type: 'RSS', name: 'Example', url: 'https://example.com/feed', config: null } as never,
      { getFetcher: vi.fn().mockReturnValue(fetcher) },
    )
    expect(result).toEqual({
      ok: true,
      itemCount: 4,
      samples: [
        { title: 'First', url: 'https://example.com/1' },
        { title: 'Second', url: 'https://example.com/2' },
        { title: 'Third', url: 'https://example.com/3' },
      ],
    })
  })

  it('returns diagnostic on failure', async () => {
    const fetcher = { fetch: vi.fn().mockRejectedValue(new DiagnosticError('HTTP', 'HTTP 403 Forbidden')) }
    const result = await testSource(
      { type: 'RSS', name: 'Example', url: 'https://example.com/feed', config: null } as never,
      { getFetcher: vi.fn().mockReturnValue(fetcher) },
    )
    expect(result.ok).toBe(false)
    expect(result.diagnostic?.code).toBe('HTTP')
  })
})
```

- [ ] **Step 6: Run service tests and confirm fail**

Run:

```bash
npm test -- src/features/sources/test-source.test.ts
```

Expected: FAIL because service does not exist.

- [ ] **Step 7: Implement source test service**

Create `src/features/sources/test-source.ts`:

```ts
import type { Source } from '@prisma/client'
import type { Fetcher } from '@/features/fetchers/types'
import { diagnosticFromUnknown, type SourceDiagnostic } from './diagnostics'

export interface TestSourceDeps {
  getFetcher: (type: string) => Fetcher
}

export interface TestSourceResult {
  ok: boolean
  itemCount: number
  samples: Array<{ title: string; url: string }>
  diagnostic?: SourceDiagnostic
}

export async function testSource(source: Source, deps: TestSourceDeps): Promise<TestSourceResult> {
  try {
    const fetcher = deps.getFetcher(source.type)
    const items = await fetcher.fetch(source)
    return {
      ok: true,
      itemCount: items.length,
      samples: items.slice(0, 3).map((item) => ({ title: item.title, url: item.url })),
    }
  } catch (err) {
    return {
      ok: false,
      itemCount: 0,
      samples: [],
      diagnostic: diagnosticFromUnknown(err),
    }
  }
}
```

- [ ] **Step 8: Run service and pipeline tests**

Run:

```bash
npm test -- src/features/sources/test-source.test.ts src/features/pipeline/fetch-stage.test.ts
```

Expected: PASS.

- [ ] **Step 9: Commit pipeline/test service**

```bash
git add src/features/pipeline/fetch-stage.ts src/features/pipeline/fetch-stage.test.ts src/features/sources/test-source.ts src/features/sources/test-source.test.ts
git commit -m "Store actionable diagnostics for source testing" \
  -m "Constraint: Test fetches must not persist items." \
  -m "Confidence: high" \
  -m "Scope-risk: narrow" \
  -m "Tested: npm test -- src/features/sources/test-source.test.ts src/features/pipeline/fetch-stage.test.ts"
```

---

## Task 5: Source Management APIs

**Files:**

- Modify: `src/app/api/sources/route.ts`
- Modify: `src/app/api/sources/route.test.ts`
- Modify: `src/app/api/sources/[id]/route.ts`
- Modify: `src/app/api/sources/[id]/route.test.ts`
- Create: `src/app/api/source-templates/route.ts`
- Create: `src/app/api/source-templates/route.test.ts`
- Create: `src/app/api/sources/test/route.ts`
- Create: `src/app/api/sources/test/route.test.ts`
- Create: `src/app/api/sources/[id]/test/route.ts`
- Create: `src/app/api/sources/[id]/test/route.test.ts`

- [ ] **Step 1: Add API tests for template listing and source creation**

Create `src/app/api/source-templates/route.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { GET } from './route'

describe('GET /api/source-templates', () => {
  it('returns source templates', async () => {
    const res = await GET()
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.some((t: { key: string }) => t.key === 'google-ai-blog')).toBe(true)
  })
})
```

Add to `src/app/api/sources/route.test.ts`:

```ts
it('creates a source from template', async () => {
  const res = await POST(new Request('http://localhost/api/sources', {
    method: 'POST',
    body: JSON.stringify({ templateKey: 'google-ai-blog' }),
    headers: { 'content-type': 'application/json' },
  }))
  const body = await res.json()
  expect(res.status).toBe(201)
  expect(body.data.name).toBe('Google AI Blog')
  expect(body.data.config.templateKey).toBe('google-ai-blog')
})

it('creates a source with config metadata', async () => {
  const res = await POST(new Request('http://localhost/api/sources', {
    method: 'POST',
    body: JSON.stringify({
      type: 'RSS',
      name: 'Custom',
      url: 'https://example.com/feed.xml',
      config: { tier: 'EXPLORE', language: 'zh' },
    }),
    headers: { 'content-type': 'application/json' },
  }))
  const body = await res.json()
  expect(body.data.config.tier).toBe('EXPLORE')
})
```

- [ ] **Step 2: Add patch config test**

Add to `src/app/api/sources/[id]/route.test.ts`:

```ts
it('edits source config', async () => {
  const source = await createSource()
  const res = await PATCH(
    new Request(`http://localhost/api/sources/${source.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ config: { tier: 'CORE', language: 'zh' } }),
      headers: { 'content-type': 'application/json' },
    }),
    { params: Promise.resolve({ id: source.id }) },
  )
  const body = await res.json()
  expect(body.data.config.tier).toBe('CORE')
})
```

- [ ] **Step 3: Add test endpoint tests**

Create tests for unsaved and saved endpoints. Mock `global.fetch` with a valid RSS response for success and an HTTP failure for failure. Assert the JSON shape contains `ok`, `itemCount`, `samples`, and `diagnostic`.

- [ ] **Step 4: Run API tests and confirm fail**

Run:

```bash
npm test -- src/app/api/source-templates/route.test.ts src/app/api/sources/route.test.ts src/app/api/sources/[id]/route.test.ts src/app/api/sources/test/route.test.ts src/app/api/sources/[id]/test/route.test.ts
```

Expected: FAIL because new routes and enhanced behavior are missing.

- [ ] **Step 5: Implement source templates API**

Create `src/app/api/source-templates/route.ts`:

```ts
import { NextResponse } from 'next/server'
import { ok } from '@/lib/api'
import { SOURCE_TEMPLATES } from '@/features/sources/templates'

export async function GET() {
  return NextResponse.json(ok(SOURCE_TEMPLATES))
}
```

- [ ] **Step 6: Enhance sources create API**

In `src/app/api/sources/route.ts`, replace local schema with `createSourceSchema`. If parsed payload has `templateKey`, use `createSourceDataFromTemplate`, merge optional URL/enabled overrides, and create source. Otherwise create from parsed custom payload including `config` and `enabled`.

- [ ] **Step 7: Enhance source patch API**

In `src/app/api/sources/[id]/route.ts`, use `patchSourceSchema` and allow `config` updates.

- [ ] **Step 8: Implement source test routes**

For unsaved route, parse `testSourceSchema`, create a Source-like object with an id placeholder and timestamps, call `testSource` with `getFetcher`, return `ok(result)`.

For saved route, load the source by id, return 404 if missing, call `testSource`, return `ok(result)`.

- [ ] **Step 9: Run API tests and confirm pass**

Run:

```bash
npm test -- src/app/api/source-templates/route.test.ts src/app/api/sources/route.test.ts src/app/api/sources/[id]/route.test.ts src/app/api/sources/test/route.test.ts src/app/api/sources/[id]/test/route.test.ts
```

Expected: PASS.

- [ ] **Step 10: Commit API changes**

```bash
git add src/app/api/source-templates src/app/api/sources src/features/sources/schema.ts src/features/sources/schema.test.ts
git commit -m "Let sources be created, edited, and tested from templates" \
  -m "Constraint: Test endpoints do not persist fetched items." \
  -m "Confidence: medium" \
  -m "Scope-risk: moderate" \
  -m "Tested: npm test -- src/app/api/source-templates/route.test.ts src/app/api/sources/route.test.ts src/app/api/sources/[id]/route.test.ts src/app/api/sources/test/route.test.ts src/app/api/sources/[id]/test/route.test.ts"
```

---

## Task 6: Source Center Page

**Files:**

- Modify: `src/app/sources/page.tsx`

- [ ] **Step 1: Add client-side helper types and functions**

Inside `src/app/sources/page.tsx`, extend `Source` with `config`, add `SourceTemplate`, `TestResult`, and diagnostic parsing helpers matching `diagnostics.ts`.

Implement helpers:

```ts
function getSourceTier(source: Source): 'CORE' | 'EXPLORE' {
  const tier = source.config?.tier
  return tier === 'CORE' || tier === 'EXPLORE' ? tier : 'EXPLORE'
}

function getDiagnostic(lastError: string | null) {
  if (!lastError) return null
  const match = lastError.match(/^\[(NETWORK|HTTP|PARSE|EMPTY|CONFIG)\]\s*(.*)$/s)
  return match ? { code: match[1], message: match[2].split('\n')[0] } : { code: 'NETWORK', message: lastError }
}
```

- [ ] **Step 2: Add page state**

Add state for templates, editing source id/form, selected template filter, template panel visibility, and per-source test result/loading.

- [ ] **Step 3: Load templates alongside sources**

Update initial effect to call both `/api/sources` and `/api/source-templates`. Keep graceful fallback if templates fail.

- [ ] **Step 4: Add top status bar**

Compute counts for total, successful, failed, never fetched, and disabled. Render as compact stat tiles above the diagnostics section.

- [ ] **Step 5: Add failure diagnostics section**

Filter `sources.filter((s) => s.lastError)`, render before other groups. Each row shows source name, type label, tier, diagnostic badge, message, suggestion, and actions.

- [ ] **Step 6: Add edit flow**

When clicking edit, populate form with `name`, `url`, and JSON-safe config fields. On save, call `PATCH /api/sources/:id`, update local state from response, and close edit mode.

Keep the form compact and inline with the current app visual style: no nested cards, 6-8px radius, dense controls.

- [ ] **Step 7: Add test fetch action**

For saved sources, call `POST /api/sources/:id/test`. Show success item count and up to 3 sample titles, or diagnostic message on failure.

- [ ] **Step 8: Add template panel**

Render templates grouped by category/language. For `requiresUrl` templates, show URL input before adding. On add, call `POST /api/sources` with `{ templateKey, url? }`.

- [ ] **Step 9: Preserve existing actions**

Keep immediate fetch, enable/disable, delete, and add custom source working. Ensure custom RSS still requires URL in the browser form.

- [ ] **Step 10: Manual browser verification**

Run:

```bash
npm run dev
```

Open `http://localhost:3001/sources`.

Expected:

- Status bar renders.
- Failed sources appear above grouped sources.
- Edit URL flow saves.
- Template panel opens and can add a source.
- Test action shows success or diagnostic result.

- [ ] **Step 11: Commit page changes**

```bash
git add src/app/sources/page.tsx
git commit -m "Turn source list into a diagnostic source center" \
  -m "Constraint: Keep the page within existing client component and visual style." \
  -m "Confidence: medium" \
  -m "Scope-risk: moderate" \
  -m "Tested: Manual verification at http://localhost:3001/sources"
```

---

## Task 7: Seed Defaults, Scripts, and Docs

**Files:**

- Modify: `prisma/seed.ts`
- Modify: `scripts/check-sources.ts`
- Modify: `scripts/check-errors.ts`
- Modify: `scripts/check-items.ts`
- Modify: `scripts/check-ai.ts`
- Modify: `scripts/reset-failed.ts`
- Modify: `scripts/run-pipeline.ts`
- Modify: `scripts/run-ai-stage.ts`
- Modify: `README.md`

- [ ] **Step 1: Fix diagnostic scripts dotenv ordering**

For scripts that import `db` or pipeline code, ensure `config()` runs before those modules are imported by changing static imports to dynamic imports inside `main()`.

Use this pattern:

```ts
import { config } from 'dotenv'
config()

async function main() {
  const { db } = await import('../src/lib/db')
  // existing script body
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
```

For `run-pipeline.ts`, dynamically import `runPipeline`. For `run-ai-stage.ts`, dynamically import both `runAiStage` and `processItem`.

- [ ] **Step 2: Update seed to use template metadata**

Add `config` metadata to defaults in `prisma/seed.ts`, keeping OpenAI/Hacker News enabled and marking community sources as `EXPLORE`. Do not enable uncertain third-party Chinese templates without a URL.

- [ ] **Step 3: Update README**

Add a short Source Center section:

```md
## Source Center

Open `/sources` to manage feeds. Core sources are intended for high-signal daily reading; explore sources are optional and may be noisier or more network-sensitive.

For Chinese sources without clear official RSS, paste a full third-party Feed/RSSHub URL into the source URL field. The app does not deploy RSSHub or scrape site HTML in the first version.
```

- [ ] **Step 4: Run script smoke checks**

Run:

```bash
env TMPDIR=/tmp npx tsx scripts/check-sources.ts
env TMPDIR=/tmp npx tsx scripts/check-items.ts
```

Expected: scripts connect to Docker Postgres and print source/item summaries.

- [ ] **Step 5: Commit scripts and docs**

```bash
git add prisma/seed.ts scripts/check-sources.ts scripts/check-errors.ts scripts/check-items.ts scripts/check-ai.ts scripts/reset-failed.ts scripts/run-pipeline.ts scripts/run-ai-stage.ts README.md
git commit -m "Document and seed source center defaults" \
  -m "Constraint: Scripts must load dotenv before constructing Prisma adapters." \
  -m "Confidence: high" \
  -m "Scope-risk: narrow" \
  -m "Tested: env TMPDIR=/tmp npx tsx scripts/check-sources.ts; env TMPDIR=/tmp npx tsx scripts/check-items.ts"
```

---

## Task 8: Final Verification

**Files:**

- No planned edits unless failures reveal necessary fixes.

- [ ] **Step 1: Run focused source tests**

Run:

```bash
npm test -- src/features/sources src/features/fetchers src/features/pipeline/fetch-stage.test.ts src/app/api/source-templates src/app/api/sources
```

Expected: PASS.

- [ ] **Step 2: Run full test suite**

Run:

```bash
npm test
```

Expected: PASS.

- [ ] **Step 3: Run lint**

Run:

```bash
npm run lint
```

Expected: PASS.

- [ ] **Step 4: Run production build**

Run:

```bash
npm run build
```

Expected: PASS.

- [ ] **Step 5: Manual source center smoke**

Run:

```bash
npm run db:start
npm run dev
```

Open `http://localhost:3001/sources` and verify:

- Failure diagnostics are visible for failing sources.
- Editing a URL persists after refresh.
- A saved source test returns success or actionable diagnostic.
- Adding a template creates a new source.
- Immediate fetch still triggers `/api/cron`.

- [ ] **Step 6: Commit any verification fixes**

If fixes were needed:

```bash
git add src/features/sources/diagnostics.ts src/app/sources/page.tsx README.md
git commit -m "Stabilize source center verification" \
  -m "Constraint: Fix only issues found during final verification." \
  -m "Confidence: high" \
  -m "Scope-risk: narrow" \
  -m "Tested: npm test; npm run lint; npm run build"
```

If no fixes were needed, do not create an empty commit.
