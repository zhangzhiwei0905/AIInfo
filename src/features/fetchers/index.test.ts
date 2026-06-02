import { describe, it, expect } from 'vitest'
import { getFetcher } from './index'

describe('getFetcher', () => {
  it('returns rss fetcher', () => {
    const f = getFetcher('RSS')
    expect(f).toBeDefined()
    expect(typeof f.fetch).toBe('function')
  })
  it('returns hackernews fetcher', () => {
    expect(getFetcher('HACKERNEWS')).toBeDefined()
  })
  it('returns reddit fetcher', () => {
    expect(getFetcher('REDDIT')).toBeDefined()
  })
  it('returns github trending fetcher', () => {
    expect(getFetcher('GITHUB_TRENDING')).toBeDefined()
  })
})
