import type { Source } from '@prisma/client'
import { DiagnosticError } from '@/features/sources/diagnostics'
import type { RawItem, Fetcher } from './types'

const AI_KEYWORDS = [
  'ai', 'llm', 'gpt', 'claude', 'gemini', 'model', 'neural', 'machine learning',
  'deep learning', 'transformer', 'diffusion', 'embedding', 'inference', 'fine-tun',
]

export function isAiRelated(title: string): boolean {
  const lower = title.toLowerCase()
  return AI_KEYWORDS.some((kw) => lower.includes(kw))
}

export function mapHnItem(item: Record<string, unknown>): RawItem {
  return {
    title: String(item.title ?? ''),
    url: String(item.url ?? `https://news.ycombinator.com/item?id=${item.id}`),
    author: item.by ? String(item.by) : undefined,
    score: typeof item.score === 'number' ? item.score : undefined,
    publishedAt: typeof item.time === 'number' ? new Date(item.time * 1000) : undefined,
  }
}

export const hnFetcher: Fetcher = {
  async fetch(_source: Source): Promise<RawItem[]> {
    const topRes = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json',
      { signal: AbortSignal.timeout(20_000) })
    if (!topRes.ok) {
      throw new DiagnosticError('HTTP', `Hacker News top stories returned HTTP ${topRes.status} ${topRes.statusText}`)
    }
    const ids: number[] = await topRes.json()
    const top100 = ids.slice(0, 100)
    const results = await Promise.allSettled(
      top100.map(async (id) => {
        const r = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`,
          { signal: AbortSignal.timeout(20_000) })
        if (!r.ok) throw new DiagnosticError('HTTP', `Hacker News item ${id} returned HTTP ${r.status} ${r.statusText}`)
        return r.json()
      })
    )
    return results
      .filter((r): r is PromiseFulfilledResult<Record<string, unknown>> =>
        r.status === 'fulfilled' && r.value?.type === 'story')
      .map((r) => r.value)
      .filter((item) => isAiRelated(String(item.title ?? '')))
      .map(mapHnItem)
  },
}
