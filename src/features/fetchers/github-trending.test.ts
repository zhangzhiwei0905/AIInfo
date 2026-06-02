import { afterEach, describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { githubTrendingFetcher, parseTrendingHtml } from './github-trending'

const html = readFileSync(join(__dirname, '__fixtures__/github-trending.html'), 'utf-8')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('parseTrendingHtml', () => {
  it('returns two repos', () => {
    const items = parseTrendingHtml(html)
    expect(items).toHaveLength(2)
  })
  it('maps title as owner/repo', () => {
    const items = parseTrendingHtml(html)
    expect(items[0].title).toBe('openai/gpt5-research')
  })
  it('maps github url', () => {
    const items = parseTrendingHtml(html)
    expect(items[0].url).toBe('https://github.com/openai/gpt5-research')
  })
  it('parses star count as score', () => {
    const items = parseTrendingHtml(html)
    expect(items[0].score).toBe(12450)
  })
  it('maps description as rawContent', () => {
    const items = parseTrendingHtml(html)
    expect(items[0].rawContent).toBeTruthy()
  })
})


describe('githubTrendingFetcher', () => {
  it('throws HTTP when trending response is not ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      text: vi.fn().mockResolvedValue('blocked'),
    }))
    await expect(githubTrendingFetcher.fetch({ config: null } as never)).rejects.toMatchObject({ code: 'HTTP' })
  })

  it('throws EMPTY when trending page has no repositories', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      text: vi.fn().mockResolvedValue('<html></html>'),
    }))
    await expect(githubTrendingFetcher.fetch({ config: null } as never)).rejects.toMatchObject({ code: 'EMPTY' })
  })
})
