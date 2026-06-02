import type { Source } from '@prisma/client'
import { DiagnosticError } from '@/features/sources/diagnostics'
import type { RawItem, Fetcher } from './types'

interface RedditPost {
  title: string
  url: string
  author: string
  score: number
  created_utc: number
  permalink: string
  is_self: boolean
}

export function mapRedditListing(listing: { data: { children: { data: RedditPost }[] } }): RawItem[] {
  return listing.data.children.map(({ data: post }) => ({
    title: post.title,
    url: post.is_self || !post.url
      ? `https://www.reddit.com${post.permalink}`
      : post.url,
    author: post.author,
    score: post.score,
    publishedAt: new Date(post.created_utc * 1000),
  }))
}

export const redditFetcher: Fetcher = {
  async fetch(source: Source): Promise<RawItem[]> {
    const config = source.config as { subreddit?: string } | null
    const sub = config?.subreddit ?? 'MachineLearning'
    const res = await fetch(
      `https://www.reddit.com/r/${sub}/hot.json?limit=50`,
      {
        headers: { 'User-Agent': 'AI-Radar/0.1' },
        signal: AbortSignal.timeout(20_000),
      }
    )
    if (!res.ok) {
      throw new DiagnosticError('HTTP', `Reddit r/${sub} returned HTTP ${res.status} ${res.statusText}`)
    }
    try {
      const json = await res.json()
      const items = mapRedditListing(json)
      if (items.length === 0) throw new DiagnosticError('EMPTY', `No posts parsed from r/${sub}`)
      return items
    } catch (err) {
      if (err instanceof DiagnosticError) throw err
      const message = err instanceof Error ? err.message : String(err)
      throw new DiagnosticError('PARSE', `Failed to parse Reddit r/${sub} response`, message)
    }
  },
}
