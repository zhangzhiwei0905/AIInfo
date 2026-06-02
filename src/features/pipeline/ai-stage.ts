import { db } from '@/lib/db'
import type { AiResult } from '@/features/ai/schema'

interface AiStageDeps {
  process: (item: { title: string; rawContent?: string | null; url: string }) => Promise<AiResult>
  limit?: number
  concurrency?: number
}

async function processOneItem(
  item: { id: string; title: string; rawContent: string | null; url: string },
  deps: AiStageDeps,
): Promise<void> {
  try {
    const result = await deps.process({
      title: item.title,
      rawContent: item.rawContent ?? undefined,
      url: item.url,
    })

    // Upsert tags and connect
    const tagRecords = await Promise.all(
      result.tags.map((name) =>
        db.tag.upsert({ where: { name }, update: {}, create: { name } }),
      ),
    )

    await db.item.update({
      where: { id: item.id },
      data: {
        summary: result.summary,
        aiStatus: 'DONE',
        aiError: null,
        tags: { connect: tagRecords.map((t) => ({ id: t.id })) },
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await db.item.update({
      where: { id: item.id },
      data: { aiStatus: 'FAILED', aiError: message },
    })
  }
}

export async function runAiStage(deps: AiStageDeps): Promise<void> {
  const limit = deps.limit ?? 20
  const concurrency = deps.concurrency ?? 3

  const pending = await db.item.findMany({
    where: { aiStatus: 'PENDING' },
    take: limit,
    select: { id: true, title: true, rawContent: true, url: true },
  })

  // Process with bounded concurrency
  for (let i = 0; i < pending.length; i += concurrency) {
    const batch = pending.slice(i, i + concurrency)
    await Promise.all(batch.map((item) => processOneItem(item, deps)))
  }
}
