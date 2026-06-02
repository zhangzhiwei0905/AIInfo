import Parser from 'rss-parser'
import type { Source } from '@prisma/client'
import { DiagnosticError } from '@/features/sources/diagnostics'
import type { RawItem, Fetcher } from './types'

const parser = new Parser()
const USER_AGENT = 'AI-Radar/0.1 (+https://localhost)'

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

function looksLikeHtml(value: string): boolean {
  return /^\s*<!doctype html/i.test(value) || /^\s*<html[\s>]/i.test(value)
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
    if (!source.url) throw new DiagnosticError('CONFIG', 'RSS source is missing URL')
    const res = await fetch(source.url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
      },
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
