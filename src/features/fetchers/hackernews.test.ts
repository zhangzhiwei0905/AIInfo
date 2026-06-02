import { afterEach, describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { hnFetcher, mapHnItem, isAiRelated } from './hackernews'

const hnItem = JSON.parse(readFileSync(join(__dirname, '__fixtures__/hn-item.json'), 'utf-8'))

afterEach(() => {
  vi.restoreAllMocks()
})

describe('mapHnItem', () => {
  it('maps title, url, author, score', () => {
    const item = mapHnItem(hnItem)
    expect(item.title).toBe('Show HN: New LLM benchmark achieves state-of-the-art results')
    expect(item.url).toBe('https://example.com/llm-benchmark')
    expect(item.author).toBe('hacker_user')
    expect(item.score).toBe(342)
  })
  it('converts unix time to Date', () => {
    const item = mapHnItem(hnItem)
    expect(item.publishedAt).toBeInstanceOf(Date)
  })
})

describe('isAiRelated', () => {
  it('matches AI keywords case-insensitively', () => {
    expect(isAiRelated('New GPT model released')).toBe(true)
    expect(isAiRelated('LLM benchmark results')).toBe(true)
    expect(isAiRelated('Machine learning paper')).toBe(true)
    expect(isAiRelated('neural network architecture')).toBe(true)
  })
  it('returns false for unrelated titles', () => {
    expect(isAiRelated('Ask HN: best keyboard for coding')).toBe(false)
    expect(isAiRelated('New JavaScript framework released')).toBe(false)
  })
})


describe('hnFetcher', () => {
  it('throws HTTP when top stories response is not ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      text: vi.fn().mockResolvedValue('server error'),
    }))
    await expect(hnFetcher.fetch({} as never)).rejects.toMatchObject({ code: 'HTTP' })
  })
})
