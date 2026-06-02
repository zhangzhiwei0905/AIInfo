import Parser from 'rss-parser'
import type { Source } from '@prisma/client'
import type { RawItem, Fetcher } from './types'

const parser = new Parser()

function extractAuthor(value: unknown): string | undefined {
  if (typeof value === 'string') return value || undefined
  if (value && typeof value === 'object') {
    // ATOM author object: { name: [...], ... }
    const obj = value as Record<string, unknown>
    const name = Array.isArray(obj.name) ? obj.name[0] : obj.name
    if (typeof name === 'string' && name) return name
  }
  return undefined
}

export async function parseRssFeed(xml: string): Promise<RawItem[]> {
  const feed = await parser.parseString(xml)
  return (feed.items ?? []).map((item) => ({
    title: item.title ?? '',
    url: item.link ?? '',
    author: extractAuthor(item.creator ?? item.author),
    rawContent: item.contentSnippet ?? item.content ?? item.summary,
    publishedAt: item.pubDate ? new Date(item.pubDate) : undefined,
  }))
}

export const rssFetcher: Fetcher = {
  async fetch(source: Source): Promise<RawItem[]> {
    if (!source.url) return []
    const res = await fetch(source.url, { signal: AbortSignal.timeout(20_000) })
    const xml = await res.text()
    return parseRssFeed(xml)
  },
}
