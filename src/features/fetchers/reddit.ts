import type { Source } from '@prisma/client'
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
        headers: { 'User-Agent': 'AIRadar/1.0' },
        signal: AbortSignal.timeout(20_000),
      }
    )
    const json = await res.json()
    return mapRedditListing(json)
  },
}
