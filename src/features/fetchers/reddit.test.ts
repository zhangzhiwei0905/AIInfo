import { afterEach, describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { mapRedditListing, redditFetcher } from './reddit'

const listing = JSON.parse(readFileSync(join(__dirname, '__fixtures__/reddit-hot.json'), 'utf-8'))

afterEach(() => {
  vi.restoreAllMocks()
})

describe('mapRedditListing', () => {
  it('maps external link posts', () => {
    const items = mapRedditListing(listing)
    expect(items[0].title).toBe('Claude 4 achieves new SOTA on coding benchmarks')
    expect(items[0].url).toBe('https://example.com/claude4-sota')
    expect(items[0].score).toBe(1250)
  })
  it('falls back to reddit permalink for self-posts', () => {
    const items = mapRedditListing(listing)
    expect(items[1].url).toContain('reddit.com')
  })
  it('converts created_utc to Date', () => {
    const items = mapRedditListing(listing)
    expect(items[0].publishedAt).toBeInstanceOf(Date)
  })
  it('returns both items', () => {
    const items = mapRedditListing(listing)
    expect(items).toHaveLength(2)
  })
})


describe('redditFetcher', () => {
  it('throws HTTP when API response is not ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      statusText: 'Too Many Requests',
      text: vi.fn().mockResolvedValue('rate limited'),
    }))
    await expect(redditFetcher.fetch({ config: { subreddit: 'LocalLLaMA' } } as never)).rejects.toMatchObject({ code: 'HTTP' })
  })
})
