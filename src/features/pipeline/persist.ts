import type { Source } from '@prisma/client'
import { db } from '@/lib/db'
import { dedupeKey } from '@/features/fetchers/dedupe'
import type { RawItem } from '@/features/fetchers/types'

export async function persistItems(
  source: Source,
  rawItems: RawItem[],
): Promise<{ inserted: number }> {
  const data = rawItems.map((item) => ({
    sourceId: source.id,
    title: item.title,
    url: item.url,
    author: item.author,
    rawContent: item.rawContent,
    publishedAt: item.publishedAt,
    score: item.score,
    dedupeKey: dedupeKey(item.url),
  }))

  const result = await db.item.createMany({ data, skipDuplicates: true })
  return { inserted: result.count }
}
