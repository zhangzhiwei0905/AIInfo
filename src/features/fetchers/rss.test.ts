import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseRssFeed } from './rss'

const xml = readFileSync(join(__dirname, '__fixtures__/sample-feed.xml'), 'utf-8')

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
