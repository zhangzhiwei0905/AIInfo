import { afterEach, describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DiagnosticError } from '@/features/sources/diagnostics'
import { parseRssFeed, rssFetcher } from './rss'

const xml = readFileSync(join(__dirname, '__fixtures__/sample-feed.xml'), 'utf-8')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('parseRssFeed', () => {
  it('returns array of RawItems', async () => {
    const items = await parseRssFeed(xml)
    expect(items).toHaveLength(2)
  })
  it('maps title and url', async () => {
    const items = await parseRssFeed(xml)
    expect(items[0].title).toBe('GPT-5 Released')
    expect(items[0].url).toBe('https://example.com/gpt5')
  })
  it('parses publishedAt as Date', async () => {
    const items = await parseRssFeed(xml)
    expect(items[0].publishedAt).toBeInstanceOf(Date)
  })
  it('maps rawContent from description', async () => {
    const items = await parseRssFeed(xml)
    expect(items[0].rawContent).toBeTruthy()
  })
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
      text: vi.fn().mockResolvedValue('<rss version="2.0"><channel><title>Empty</title><description>Empty</description><link>https://example.com</link></channel></rss>'),
    }))
    await expect(rssFetcher.fetch({ url: 'https://example.com/feed' } as never)).rejects.toMatchObject({
      code: 'EMPTY',
    })
  })
})
