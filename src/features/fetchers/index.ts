import type { Fetcher } from './types'
import { rssFetcher } from './rss'
import { hnFetcher } from './hackernews'
import { redditFetcher } from './reddit'
import { githubTrendingFetcher } from './github-trending'

const registry: Record<string, Fetcher> = {
  RSS: rssFetcher,
  HACKERNEWS: hnFetcher,
  REDDIT: redditFetcher,
  GITHUB_TRENDING: githubTrendingFetcher,
}

export function getFetcher(type: string): Fetcher {
  const fetcher = registry[type]
  if (!fetcher) throw new Error(`Unknown fetcher type: ${type}`)
  return fetcher
}
