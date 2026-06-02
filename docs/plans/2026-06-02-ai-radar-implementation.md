# AI Radar Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a personal AI-news aggregator web app that fetches multi-source AI news, generates Chinese summaries + tags via DeepSeek, and produces a daily digest.

**Architecture:** Next.js (App Router) full-stack monolith. Frontend (RSC + Tailwind), API Route Handlers, and an in-process node-cron scheduler all run in one pm2 process. Service layer talks to PostgreSQL via Prisma. Fetching and AI processing are decoupled through an `aiStatus` state machine so AI failures never block news display.

**Tech Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · PostgreSQL · Prisma · node-cron · DeepSeek API (via openai SDK) · zod · Vitest · Playwright · pm2.

**Design doc:** `docs/plans/2026-06-02-ai-radar-design.md`

---

## Conventions for the implementing engineer

- **You know nothing about this codebase — it starts empty.** Follow paths exactly.
- **TDD always:** write the failing test, watch it fail, write minimal code, watch it pass, commit. Never write implementation before the test.
- **Commit after every passing test.** Small commits. Conventional Commits format (`feat:`, `test:`, `chore:`, `fix:`, `docs:`).
- **Package manager:** use `npm`. Run `npm` scripts exactly as written.
- **Test DB:** integration tests need a real PostgreSQL. Use a separate database named `airadar_test` (connection via `DATABASE_URL` in `.env.test`).
- **Never commit secrets.** `.env*` (except `.env.example`) is gitignored.
- **zod at every boundary.** All external data (RSS/JSON/HTML, env vars, DeepSeek responses) is validated before use.
- **Immutable style:** return new objects, don't mutate inputs.

---

## Phase 0 — Project Scaffold

### Task 0.1: Initialize Next.js + TypeScript project

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `.gitignore`, `src/app/layout.tsx`, `src/app/page.tsx`

**Step 1:** Scaffold the app non-interactively.

Run:
```bash
npx create-next-app@latest . --typescript --tailwind --app --src-dir --no-import-alias --use-npm --eslint
```
Expected: project files created in current dir (it's empty except `docs/` and `.git/`). If it complains the dir isn't empty, answer to proceed — `docs/` and `.git/` are fine.

**Step 2:** Verify dev server boots.

Run: `npm run dev` then `curl -s localhost:3000 | head -5`, then stop the server.
Expected: HTML returned, no crash.

**Step 3:** Ensure `.gitignore` covers env files. Confirm these lines exist (append if missing):
```
.env
.env.*
!.env.example
```

**Step 4: Commit**
```bash
git add -A
git commit -m "chore: scaffold Next.js + TypeScript + Tailwind app"
```

---

### Task 0.2: Install dependencies

**Step 1:** Install runtime + dev deps.

Run:
```bash
npm install @prisma/client zod rss-parser node-cron openai cheerio
npm install -D prisma vitest @vitest/coverage-v8 @types/node-cron @playwright/test @faker-js/faker tsx dotenv-cli
```
Expected: installs succeed.

**Step 2:** Add scripts to `package.json` (`scripts` block):
```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:cov": "vitest run --coverage",
    "test:e2e": "playwright test",
    "db:migrate": "prisma migrate dev",
    "db:generate": "prisma generate",
    "db:studio": "prisma studio"
  }
}
```

**Step 3: Commit**
```bash
git add package.json package-lock.json
git commit -m "chore: add dependencies and npm scripts"
```

---

### Task 0.3: Configure Vitest

**Files:**
- Create: `vitest.config.ts`, `src/test/setup.ts`

**Step 1:** Create `vitest.config.ts`:
```typescript
import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.ts'],
    coverage: { provider: 'v8', reporter: ['text', 'html'] },
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
})
```

**Step 2:** Create `src/test/setup.ts` (empty for now, placeholder):
```typescript
// Global test setup. Extended in later tasks.
```

**Step 3:** Add a smoke test `src/test/smoke.test.ts`:
```typescript
import { describe, it, expect } from 'vitest'

describe('smoke', () => {
  it('runs', () => {
    expect(1 + 1).toBe(2)
  })
})
```

**Step 4:** Run: `npm test`
Expected: 1 passing test.

**Step 5: Commit**
```bash
git add vitest.config.ts src/test/
git commit -m "chore: configure Vitest with smoke test"
```

---

### Task 0.4: Environment variable validation (zod)

**Files:**
- Create: `src/lib/env.ts`, `src/lib/env.test.ts`, `.env.example`

**Step 1: Write the failing test** `src/lib/env.test.ts`:
```typescript
import { describe, it, expect } from 'vitest'
import { parseEnv } from './env'

describe('parseEnv', () => {
  it('parses valid env', () => {
    const env = parseEnv({
      DATABASE_URL: 'postgresql://localhost:5432/airadar',
      DEEPSEEK_API_KEY: 'sk-test',
    })
    expect(env.DATABASE_URL).toContain('postgresql')
    expect(env.DEEPSEEK_API_KEY).toBe('sk-test')
  })

  it('throws on missing DATABASE_URL', () => {
    expect(() => parseEnv({ DEEPSEEK_API_KEY: 'sk-test' })).toThrow()
  })

  it('throws on missing DEEPSEEK_API_KEY', () => {
    expect(() => parseEnv({ DATABASE_URL: 'postgresql://x' })).toThrow()
  })
})
```

**Step 2:** Run: `npm test src/lib/env.test.ts`
Expected: FAIL (`parseEnv` not defined).

**Step 3: Implement** `src/lib/env.ts`:
```typescript
import { z } from 'zod'

const envSchema = z.object({
  DATABASE_URL: z.string().url().or(z.string().startsWith('postgresql://')),
  DEEPSEEK_API_KEY: z.string().min(1),
  DEEPSEEK_BASE_URL: z.string().default('https://api.deepseek.com'),
  DEEPSEEK_MODEL: z.string().default('deepseek-chat'),
})

export type Env = z.infer<typeof envSchema>

export function parseEnv(raw: NodeJS.ProcessEnv | Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(raw)
  if (!result.success) {
    throw new Error(`Invalid environment: ${result.error.message}`)
  }
  return result.data
}

// Lazy singleton — validated on first access, not at import time (keeps tests isolated).
let cached: Env | null = null
export function env(): Env {
  if (!cached) cached = parseEnv(process.env)
  return cached
}
```

**Step 4:** Run: `npm test src/lib/env.test.ts`
Expected: PASS.

**Step 5:** Create `.env.example`:
```
DATABASE_URL=postgresql://user:password@localhost:5432/airadar
DEEPSEEK_API_KEY=sk-your-key-here
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
```

**Step 6: Commit**
```bash
git add src/lib/env.ts src/lib/env.test.ts .env.example
git commit -m "feat: add zod-validated environment config"
```

---

## Phase 1 — Data Layer (Prisma)

### Task 1.1: Prisma schema + initial migration

**Files:**
- Create: `prisma/schema.prisma`, `src/lib/db.ts`

**Step 1:** Init Prisma. Run: `npx prisma init --datasource-provider postgresql`
Then replace `prisma/schema.prisma` with the full schema from the design doc section 3 (Source, Item, Tag, Digest models + SourceType/AIStatus enums).

**Step 2:** Create `src/lib/db.ts` (Prisma singleton — avoids exhausting connections in dev hot-reload):
```typescript
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const db = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
```

**Step 3:** Set `DATABASE_URL` in `.env` to a local Postgres (create DB `airadar` first). Run:
```bash
npm run db:migrate -- --name init
```
Expected: migration created and applied, `@prisma/client` generated.

**Step 4: Commit**
```bash
git add prisma/ src/lib/db.ts
git commit -m "feat: add Prisma schema and database singleton"
```

---

### Task 1.2: Test database helper

**Files:**
- Create: `.env.test`, `src/test/db.ts`
- Modify: `src/test/setup.ts`

**Step 1:** Create `.env.test` (gitignored):
```
DATABASE_URL=postgresql://user:password@localhost:5432/airadar_test
DEEPSEEK_API_KEY=sk-test
```
Create the `airadar_test` database locally and run `dotenv -e .env.test -- prisma migrate deploy`.

**Step 2:** Create `src/test/db.ts` — a truncate helper for integration tests:
```typescript
import { db } from '@/lib/db'

export async function resetDb() {
  // Order matters for FK constraints; tags/items first.
  await db.item.deleteMany()
  await db.tag.deleteMany()
  await db.source.deleteMany()
  await db.digest.deleteMany()
}
```

**Step 3:** Update `src/test/setup.ts` to load `.env.test`:
```typescript
import { config } from 'dotenv'
config({ path: '.env.test' })
```

**Step 4:** Add an integration smoke test `src/test/db.test.ts`:
```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/lib/db'
import { resetDb } from './db'

describe('db integration', () => {
  beforeEach(resetDb)

  it('creates and reads a source', async () => {
    const s = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    const found = await db.source.findUnique({ where: { id: s.id } })
    expect(found?.name).toBe('Test')
  })
})
```

**Step 5:** Run: `npm test src/test/db.test.ts`
Expected: PASS (requires `airadar_test` DB up).

**Step 6: Commit**
```bash
git add .env.test.example src/test/ # create .env.test.example mirroring .env.test without secrets
git commit -m "test: add test database helper and integration smoke test"
```
> Note: commit `.env.test.example`, NOT `.env.test`.

---

## Phase 2 — Core Utilities

### Task 2.1: URL normalization + dedupeKey

**Files:**
- Create: `src/features/fetchers/dedupe.ts`, `src/features/fetchers/dedupe.test.ts`

**Step 1: Write the failing test:**
```typescript
import { describe, it, expect } from 'vitest'
import { normalizeUrl, dedupeKey } from './dedupe'

describe('normalizeUrl', () => {
  it('strips utm params', () => {
    expect(normalizeUrl('https://a.com/x?utm_source=hn&id=5'))
      .toBe('https://a.com/x?id=5')
  })
  it('strips fragments', () => {
    expect(normalizeUrl('https://a.com/x#section')).toBe('https://a.com/x')
  })
  it('lowercases host, keeps path case', () => {
    expect(normalizeUrl('https://A.COM/Path')).toBe('https://a.com/Path')
  })
  it('removes trailing slash', () => {
    expect(normalizeUrl('https://a.com/x/')).toBe('https://a.com/x')
  })
})

describe('dedupeKey', () => {
  it('is stable for equivalent urls', () => {
    expect(dedupeKey('https://a.com/x?utm_source=hn'))
      .toBe(dedupeKey('https://a.com/x'))
  })
  it('differs for different urls', () => {
    expect(dedupeKey('https://a.com/x')).not.toBe(dedupeKey('https://a.com/y'))
  })
})
```

**Step 2:** Run: `npm test src/features/fetchers/dedupe.test.ts` — Expected: FAIL.

**Step 3: Implement** `src/features/fetchers/dedupe.ts`:
```typescript
import { createHash } from 'node:crypto'

const TRACKING_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref']

export function normalizeUrl(raw: string): string {
  const u = new URL(raw)
  u.hostname = u.hostname.toLowerCase()
  u.hash = ''
  for (const p of TRACKING_PARAMS) u.searchParams.delete(p)
  let s = u.toString()
  if (s.endsWith('/')) s = s.slice(0, -1)
  return s
}

export function dedupeKey(url: string): string {
  return createHash('sha256').update(normalizeUrl(url)).digest('hex')
}
```

**Step 4:** Run the test — Expected: PASS.

**Step 5: Commit**
```bash
git add src/features/fetchers/dedupe.ts src/features/fetchers/dedupe.test.ts
git commit -m "feat: add URL normalization and dedupe key"
```

---

### Task 2.2: API response envelope

**Files:**
- Create: `src/lib/api.ts`, `src/lib/api.test.ts`

**Step 1: Write the failing test:**
```typescript
import { describe, it, expect } from 'vitest'
import { ok, fail } from './api'

describe('api envelope', () => {
  it('wraps success', () => {
    expect(ok({ a: 1 })).toEqual({ success: true, data: { a: 1 }, error: null })
  })
  it('wraps success with meta', () => {
    expect(ok([1], { total: 1, page: 1, limit: 20 })).toEqual({
      success: true, data: [1], error: null, meta: { total: 1, page: 1, limit: 20 },
    })
  })
  it('wraps failure', () => {
    expect(fail('boom')).toEqual({ success: false, data: null, error: 'boom' })
  })
})
```

**Step 2:** Run — Expected: FAIL.

**Step 3: Implement** `src/lib/api.ts`:
```typescript
export interface Meta { total: number; page: number; limit: number }

export function ok<T>(data: T, meta?: Meta) {
  return meta
    ? { success: true as const, data, error: null, meta }
    : { success: true as const, data, error: null }
}

export function fail(error: string) {
  return { success: false as const, data: null, error }
}
```

**Step 4:** Run — Expected: PASS.

**Step 5: Commit**
```bash
git add src/lib/api.ts src/lib/api.test.ts
git commit -m "feat: add API response envelope helpers"
```

---

## Phase 3 — Fetchers

> Each fetcher implements the `Fetcher` interface and is tested against **local fixtures only** (no network). Save raw samples under `src/features/fetchers/__fixtures__/`.

### Task 3.1: Fetcher types + registry

**Files:**
- Create: `src/features/fetchers/types.ts`

**Step 1:** Create `src/features/fetchers/types.ts`:
```typescript
import type { Source, SourceType } from '@prisma/client'

export interface RawItem {
  title: string
  url: string
  author?: string
  rawContent?: string
  publishedAt?: Date
  score?: number
}

export interface Fetcher {
  type: SourceType
  fetch(source: Source): Promise<RawItem[]>
}
```
(No test — pure types. Commit with the first fetcher.)

---

### Task 3.2: RSS fetcher

**Files:**
- Create: `src/features/fetchers/rss.ts`, `src/features/fetchers/rss.test.ts`, `src/features/fetchers/__fixtures__/sample-feed.xml`

**Step 1:** Save a small real RSS XML sample to `__fixtures__/sample-feed.xml` (2-3 `<item>` entries with title, link, pubDate, description).

**Step 2: Write the failing test** `rss.test.ts` — parse the fixture (inject parser or pass XML string), assert `RawItem[]` mapping (title, url, publishedAt as Date, rawContent from description).

```typescript
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseRssFeed } from './rss'

const xml = readFileSync(join(__dirname, '__fixtures__/sample-feed.xml'), 'utf-8')

describe('parseRssFeed', () => {
  it('maps items to RawItem', async () => {
    const items = await parseRssFeed(xml)
    expect(items.length).toBeGreaterThan(0)
    expect(items[0].title).toBeTruthy()
    expect(items[0].url).toMatch(/^https?:\/\//)
    expect(items[0].publishedAt).toBeInstanceOf(Date)
  })
})
```

**Step 3:** Run — Expected: FAIL.

**Step 4: Implement** `rss.ts` — split a pure `parseRssFeed(xml: string)` (testable) from the network-fetching `rssFetcher` (uses `rss-parser`'s `parseString`). The `Fetcher.fetch` downloads `source.url` then calls `parseRssFeed`.

**Step 5:** Run — Expected: PASS.

**Step 6: Commit**
```bash
git add src/features/fetchers/types.ts src/features/fetchers/rss.ts src/features/fetchers/rss.test.ts src/features/fetchers/__fixtures__/sample-feed.xml
git commit -m "feat: add RSS fetcher with fixture-based tests"
```

---

### Task 3.3: Hacker News fetcher

**Files:**
- Create: `src/features/fetchers/hackernews.ts`, `.test.ts`, fixtures `hn-item.json`

**Step 1:** Save a sample HN item JSON fixture (fields: `title`, `url`, `by`, `score`, `time`, `type: "story"`).

**Step 2: Write the failing test** — `mapHnItem(json)` returns a `RawItem` (title, url, author=by, score, publishedAt from unix `time`). Also test filtering: `isAiRelated(title)` returns true for titles containing AI keywords (case-insensitive: "AI", "LLM", "GPT", "model", "neural", "machine learning"), false otherwise.

**Step 3:** Run — FAIL.

**Step 4: Implement** `hackernews.ts`: pure `mapHnItem` + `isAiRelated` + keyword list. `Fetcher.fetch` calls Firebase API `topstories.json`, takes top ~100 ids, fetches each `item/{id}.json`, maps, filters by `isAiRelated`. (Network code is thin; logic is tested.)

**Step 5:** Run — PASS.

**Step 6: Commit** `feat: add Hacker News fetcher with AI keyword filter`

---

### Task 3.4: Reddit fetcher

**Files:**
- Create: `src/features/fetchers/reddit.ts`, `.test.ts`, fixture `reddit-hot.json`

**Step 1:** Save a sample `r/MachineLearning/hot.json` fixture (the `data.children[].data` shape: `title`, `url`, `author`, `score`, `created_utc`, `permalink`).

**Step 2: Write failing test** — `mapRedditListing(json)` returns `RawItem[]`; prefer external `url` but fall back to `https://reddit.com{permalink}` for self-posts; `publishedAt` from `created_utc`.

**Step 3:** FAIL → **Step 4:** Implement (`Fetcher.fetch` reads `config.subreddit`, GETs `https://www.reddit.com/r/{sub}/hot.json` with a `User-Agent` header). **Step 5:** PASS.

**Step 6: Commit** `feat: add Reddit fetcher`

---

### Task 3.5: GitHub Trending fetcher

**Files:**
- Create: `src/features/fetchers/github-trending.ts`, `.test.ts`, fixture `github-trending.html`

**Step 1:** Save a real snapshot of `github.com/trending` HTML to the fixture.

**Step 2: Write failing test** — `parseTrendingHtml(html)` uses `cheerio` to extract repos into `RawItem[]` (title=`owner/repo`, url=full repo URL, rawContent=description, score=star count parsed to int).

**Step 3:** FAIL → **Step 4:** Implement (`Fetcher.fetch` GETs `https://github.com/trending?since=daily` + optional `config.language`, passes HTML to `parseTrendingHtml`). **Step 5:** PASS.

**Step 6: Commit** `feat: add GitHub Trending fetcher`

---

### Task 3.6: Fetcher registry

**Files:**
- Create: `src/features/fetchers/index.ts`, `.test.ts`

**Step 1: Write failing test** — `getFetcher(type)` returns the right fetcher for each `SourceType`; throws on unknown type.

**Step 2:** FAIL → **Step 3:** Implement a `Record<SourceType, Fetcher>` map + `getFetcher`. **Step 4:** PASS.

**Step 5: Commit** `feat: add fetcher registry`

---

## Phase 4 — AI Processing (DeepSeek)

### Task 4.1: DeepSeek client wrapper

**Files:**
- Create: `src/lib/deepseek.ts`

**Step 1:** Implement a thin client (no test — it's an SDK config; logic is tested in 4.2/4.3 with a mocked client):
```typescript
import OpenAI from 'openai'
import { env } from './env'

let client: OpenAI | null = null
export function deepseek(): OpenAI {
  if (!client) {
    const e = env()
    client = new OpenAI({ apiKey: e.DEEPSEEK_API_KEY, baseURL: e.DEEPSEEK_BASE_URL })
  }
  return client
}
```

**Step 2: Commit** `feat: add DeepSeek client wrapper`

---

### Task 4.2: Controlled tag set + response schema

**Files:**
- Create: `src/features/ai/tags.ts`, `src/features/ai/schema.ts`, `src/features/ai/schema.test.ts`

**Step 1: Write failing test** for the zod parser `parseAiResponse(jsonString)`:
- valid `{ "summary": "...", "tags": ["LLM","开源"] }` → returns typed object
- tags not in the controlled set are dropped (filtered)
- invalid JSON throws
- missing summary throws

**Step 2:** FAIL.

**Step 3: Implement** `tags.ts` (controlled set):
```typescript
export const CONTROLLED_TAGS = [
  'LLM', '多模态', 'Agent', '推理', '开源', '芯片', '产品', '安全', '研究', '机器人',
] as const
export type ControlledTag = typeof CONTROLLED_TAGS[number]
```
And `schema.ts`:
```typescript
import { z } from 'zod'
import { CONTROLLED_TAGS } from './tags'

const raw = z.object({
  summary: z.string().min(1),
  tags: z.array(z.string()).default([]),
})

export interface AiResult { summary: string; tags: string[] }

export function parseAiResponse(jsonString: string): AiResult {
  const parsed = raw.parse(JSON.parse(jsonString))
  const allowed = new Set<string>(CONTROLLED_TAGS)
  return { summary: parsed.summary, tags: parsed.tags.filter((t) => allowed.has(t)) }
}
```

**Step 4:** PASS.

**Step 5: Commit** `feat: add controlled tag set and AI response schema`

---

### Task 4.3: Summarize + classify (single call)

**Files:**
- Create: `src/features/ai/process.ts`, `src/features/ai/process.test.ts`

**Step 1: Write failing test** — `processItem({ title, rawContent, url }, client)` accepts an injected client (dependency injection for testability), calls chat completions, and returns the parsed `AiResult`. Mock the client to return a fixed JSON content; assert the system prompt includes the controlled tags and that the result is parsed via `parseAiResponse`.

```typescript
import { describe, it, expect, vi } from 'vitest'
import { processItem } from './process'

const mockClient = {
  chat: { completions: { create: vi.fn().mockResolvedValue({
    choices: [{ message: { content: '{"summary":"测试摘要","tags":["LLM"]}' } }],
  }) } },
}

describe('processItem', () => {
  it('returns parsed summary and tags', async () => {
    const r = await processItem({ title: 'T', rawContent: 'C', url: 'https://a.com' }, mockClient as any)
    expect(r.summary).toBe('测试摘要')
    expect(r.tags).toEqual(['LLM'])
    expect(mockClient.chat.completions.create).toHaveBeenCalled()
  })
})
```

**Step 2:** FAIL.

**Step 3: Implement** `process.ts` — build a system prompt (fixed: explains it summarizes in Chinese in 2-3 sentences, returns strict JSON `{summary, tags}`, tags chosen only from `CONTROLLED_TAGS`), user message with title+content+url, `response_format: { type: 'json_object' }`, model from `env().DEEPSEEK_MODEL`, then `parseAiResponse(content)`. Accept the client as a param defaulting to `deepseek()`.

**Step 4:** PASS.

**Step 5: Commit** `feat: add DeepSeek summarize+classify processing`

---

### Task 4.4: Daily digest generation

**Files:**
- Create: `src/features/ai/digest.ts`, `src/features/ai/digest.test.ts`

**Step 1: Write failing test** — `buildDigestPrompt(items)` produces a prompt grouping inputs; `generateDigest(items, client)` returns markdown string from a mocked client. Test the prompt-builder (pure) thoroughly; test `generateDigest` with a mocked client returning markdown.

**Step 2:** FAIL → **Step 3:** Implement: pure `buildDigestPrompt` (list items with title/summary/score/url, instruct grouping into 🔥重点/📦开源/📄研究 with original links, output Markdown) + `generateDigest` calling DeepSeek. **Step 4:** PASS.

**Step 5: Commit** `feat: add daily digest generation`

---

## Phase 5 — Pipeline Orchestration

### Task 5.1: Persist fetched items (dedupe + insert)

**Files:**
- Create: `src/features/pipeline/persist.ts`, `src/features/pipeline/persist.test.ts` (integration — uses test DB)

**Step 1: Write failing integration test** (`beforeEach(resetDb)`):
- Given a Source and an array of `RawItem`s, `persistItems(source, rawItems)` inserts them with `aiStatus=PENDING` and computed `dedupeKey`.
- Calling it twice with the same items inserts no duplicates (returns count of new inserts = 0 second time).

**Step 2:** FAIL.

**Step 3: Implement** `persist.ts` — map each `RawItem` to a `Item` create input (compute `dedupeKey` from url), use `db.item.createMany({ data, skipDuplicates: true })`, return `{ inserted: result.count }`.

**Step 4:** PASS.

**Step 5: Commit** `feat: add item persistence with dedupe`

---

### Task 5.2: Fetch stage (per-source error isolation)

**Files:**
- Create: `src/features/pipeline/fetch-stage.ts`, `.test.ts` (integration)

**Step 1: Write failing test** — `runFetchStage(sources, { getFetcher })` with one source whose fetcher throws and one that succeeds: the good source's items are persisted, the failing source updates `lastError`, and the whole call does NOT reject. Inject `getFetcher` for mocking.

**Step 2:** FAIL.

**Step 3: Implement** `fetch-stage.ts` — for each enabled source: try fetch → persist → update `lastFetchedAt`, clear `lastError`; catch → update `lastError` with message + timestamp. Wrap each source independently (`Promise.allSettled`).

**Step 4:** PASS.

**Step 5: Commit** `feat: add fetch stage with per-source error isolation`

---

### Task 5.3: AI stage (state machine + retry)

**Files:**
- Create: `src/features/pipeline/ai-stage.ts`, `.test.ts` (integration)

**Step 1: Write failing test** — seed Items with `aiStatus=PENDING`. `runAiStage({ process, limit, concurrency })` (inject `process`): on success sets `summary`, connects `tags` (creating Tag rows), `aiStatus=DONE`; on thrown error sets `aiStatus=FAILED` + `aiError`. Assert only `limit` items processed per run.

**Step 2:** FAIL.

**Step 3: Implement** `ai-stage.ts` — query `PENDING` items (take `limit`), process with bounded concurrency (simple promise pool, default 3), upsert tags by name + connect, update item. Catch per-item → FAILED.

**Step 4:** PASS.

**Step 5: Commit** `feat: add AI stage with state machine and tag upsert`

---

### Task 5.4: Pipeline entrypoint

**Files:**
- Create: `src/features/pipeline/run.ts`, `.test.ts`

**Step 1: Write failing test** — `runPipeline()` calls fetch stage then AI stage in order (mock both, assert call order). Include a simple in-memory single-run lock: a second concurrent `runPipeline()` returns early without double-running.

**Step 2:** FAIL → **Step 3:** Implement `run.ts` with module-level `isRunning` boolean lock + sequential `runFetchStage` then `runAiStage`, with start/end `console.log`. **Step 4:** PASS.

**Step 5: Commit** `feat: add pipeline entrypoint with single-run lock`

---

### Task 5.5: Digest job

**Files:**
- Create: `src/features/pipeline/digest-job.ts`, `.test.ts` (integration)

**Step 1: Write failing test** — seed DONE items within last 24h; `runDigestJob({ generate })` (inject generator) selects them, calls generate, upserts a `Digest` row for today (re-run overwrites, not duplicates — `date` unique).

**Step 2:** FAIL → **Step 3:** Implement (query last-24h DONE items ordered by score desc, take top N=30, `generate`, `db.digest.upsert` on `date`). **Step 4:** PASS.

**Step 5: Commit** `feat: add daily digest job`

---

## Phase 6 — API Route Handlers

### Task 6.1: GET /api/items (list, filter, paginate)

**Files:**
- Create: `src/app/api/items/route.ts`, `src/app/api/items/route.test.ts`

**Step 1: Write failing test** — invoke the route handler with a `Request` carrying query params (`?page=1&limit=20&filter=unread&tag=LLM&q=search`). Seed DB. Assert envelope shape, correct filtering (unread → `isRead=false`, starred → `isStarred=true`, tag filter, title `q` contains), and `meta` pagination.

**Step 2:** FAIL.

**Step 3: Implement** `route.ts` — parse query with zod, build Prisma `where`, `findMany` + `count`, return `ok(items, meta)`. Validate/clamp `limit` (max 50).

**Step 4:** PASS.

**Step 5: Commit** `feat: add GET /api/items with filtering and pagination`

---

### Task 6.2: PATCH /api/items/[id] (read/star toggle)

**Files:**
- Create: `src/app/api/items/[id]/route.ts`, `.test.ts`

**Step 1: Write failing test** — PATCH body `{ isRead: true }` updates the item; `{ isStarred: true }` updates star; invalid body → 400 with `fail(...)`.

**Step 2:** FAIL → **Step 3:** Implement (zod body `{ isRead?: boolean, isStarred?: boolean }`, `db.item.update`). **Step 4:** PASS.

**Step 5: Commit** `feat: add PATCH /api/items/[id] for read/star`

---

### Task 6.3: GET /api/digest

**Files:**
- Create: `src/app/api/digest/route.ts`, `.test.ts`

**Step 1: Write failing test** — `?date=YYYY-MM-DD` returns that digest; no date returns latest; missing → `ok(null)`.

**Step 2:** FAIL → **Step 3:** Implement. **Step 4:** PASS.

**Step 5: Commit** `feat: add GET /api/digest`

---

### Task 6.4: Sources CRUD + manual cron trigger

**Files:**
- Create: `src/app/api/sources/route.ts` (GET list, POST create), `src/app/api/sources/[id]/route.ts` (PATCH toggle/edit, DELETE), `src/app/api/cron/route.ts` (POST → runPipeline), plus `.test.ts` for each.

**Step 1–4 (repeat TDD per handler):**
- `GET /api/sources` → list all with lastFetchedAt/lastError.
- `POST /api/sources` → zod-validated create (type, name, url, config).
- `PATCH /api/sources/[id]` → toggle `enabled` / edit fields.
- `DELETE /api/sources/[id]` → delete (cascades items).
- `POST /api/cron` → triggers `runPipeline()`, returns `ok({ triggered: true })`. (Guard: in prod, optionally require a secret header — validate `x-cron-secret` against an env var; skip if unset.)

**Step 5: Commit** (one commit per handler) e.g. `feat: add sources CRUD API`, `feat: add manual cron trigger API`

---

## Phase 7 — Frontend

> **REQUIRED SUB-SKILL when building UI:** use `frontend-design` and `design-taste-frontend`. Apply the editorial, anti-slop, no-AI-look direction from design doc section 5: warm near-white background, one restrained accent, no gradients, strong type contrast, light/dark toggle. Run the design-taste pre-flight check before finalizing.

### Task 7.1: Design tokens + Tailwind theme + dark mode

**Files:**
- Modify: `src/app/globals.css`, `tailwind.config.ts`, `src/app/layout.tsx`
- Create: `src/components/theme-toggle.tsx`

**Steps:** Define CSS variables for the editorial palette (light + dark), wire Tailwind `darkMode: 'class'`, add a theme toggle (persist to `localStorage`, respect `prefers-color-scheme`). Set base typography (font stack, line-height, measure). Manual check in browser. **Commit** `feat: add design tokens, Tailwind theme, dark mode toggle`.

> UI tasks are visual — verify in the browser rather than unit tests. Keep a Playwright smoke test (Task 7.6) as the regression guard.

### Task 7.2: ItemCard component

**Files:** `src/components/item-card.tsx`

Card showing title (link, opens new tab + marks read), AI Chinese summary, tag chips, source name, score, relative time; read state visually dimmed; star toggle button. Wire to `PATCH /api/items/[id]`. **Commit** `feat: add ItemCard component`.

### Task 7.3: Feed page `/`

**Files:** `src/app/page.tsx`, `src/components/filter-bar.tsx`, `src/components/tag-filter.tsx`

Top bar (app name + segmented All/Unread/Starred + search), horizontal tag filter, item list fetched from `/api/items`. Client-side filter state drives query params. Editorial non-uniform layout. **Commit** `feat: add feed page with filtering and search`.

### Task 7.4: Digest page `/digest`

**Files:** `src/app/digest/page.tsx`

Render digest markdown (use a markdown renderer — install `react-markdown`), date switcher to browse history, magazine reading layout. **Commit** `feat: add digest page`.

### Task 7.5: Sources page `/sources`

**Files:** `src/app/sources/page.tsx`, `src/components/source-form.tsx`

List sources (name/type/enabled/lastFetchedAt/lastError in red), add/edit/delete, enable toggle, "Fetch now" button → `POST /api/cron`. **Commit** `feat: add sources management page`.

### Task 7.6: Playwright E2E smoke

**Files:** `playwright.config.ts`, `e2e/feed.spec.ts`, `e2e/digest.spec.ts`

**Step 1:** `npx playwright install --with-deps chromium`. Configure `playwright.config.ts` with `webServer` running `npm run build && npm start` against a seeded test DB.

**Step 2: Write E2E:** feed loads → click a tag filter → mark item read/star; digest page renders. Seed minimal data via a script before tests.

**Step 3:** Run `npm run test:e2e` — Expected: PASS.

**Step 4: Commit** `test: add Playwright E2E smoke tests`

---

## Phase 8 — Scheduler & Seed

### Task 8.1: node-cron registration via instrumentation

**Files:**
- Create: `src/instrumentation.ts`
- Modify: `next.config.ts` (ensure `instrumentationHook` enabled if needed for the Next version)

**Step 1:** Implement `register()` in `instrumentation.ts`: only run when `process.env.NEXT_RUNTIME === 'nodejs'`. Schedule `runPipeline` every 30 min (`*/30 * * * *`) and `runDigestJob` daily at 08:00 (`0 8 * * *`). Guard against double-registration in dev.

**Step 2:** Manual verify: start app, confirm a log line on schedule (or temporarily set `* * * * *` to see it fire, then revert).

**Step 3: Commit** `feat: register node-cron scheduler via instrumentation`

### Task 8.2: Seed default sources

**Files:**
- Create: `prisma/seed.ts`
- Modify: `package.json` (`prisma.seed` config)

**Step 1:** Seed script inserts default sources: a few AI-lab RSS feeds (OpenAI, Anthropic, Google AI, HuggingFace blogs), GitHub Trending (language: unset/all), HN, Reddit (`MachineLearning`, `LocalLLaMA`).

**Step 2:** Run `npx prisma db seed`. Verify rows.

**Step 3: Commit** `chore: add seed script with default AI sources`

---

## Phase 9 — Deployment Prep (Aliyun)

### Task 9.1: Production config + pm2

**Files:**
- Create: `ecosystem.config.js` (pm2), `DEPLOY.md`

**Steps:** pm2 config running `npm start` (after `npm run build`), `instances: 1` (cron must not run in multiple instances). `DEPLOY.md` documents: install Node + PostgreSQL on Aliyun, set `.env`, `npm ci`, `prisma migrate deploy`, `prisma db seed`, `npm run build`, `pm2 start ecosystem.config.js`, reverse proxy (nginx) notes. **Commit** `docs: add deployment guide and pm2 config`.

### Task 9.2: Full verification pass

**Steps:**
- `npm run test:cov` — confirm coverage on core logic (dedupe, fetchers, AI parse, pipeline, API) ≥ 80%.
- `npm run build` — clean production build.
- `npm run test:e2e` — green.
- Manual: trigger `/api/cron`, confirm items appear with summaries+tags, generate a digest, browse all three pages in light + dark.

**Commit** any fixes. Final commit `chore: verification pass green`.

---

## Done criteria

- All three pages work (feed / digest / sources) in light & dark.
- Cron fetches on schedule; AI summaries + tags populate; daily digest generates.
- Per-source failures isolated and surfaced; AI failures don't block news display.
- Core-logic test coverage ≥ 80%; E2E smoke green; production build clean.
- `DEPLOY.md` lets you stand it up on Aliyun with pm2.
