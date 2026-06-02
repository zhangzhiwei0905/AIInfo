import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseTrendingHtml } from './github-trending'

const html = readFileSync(join(__dirname, '__fixtures__/github-trending.html'), 'utf-8')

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
