import { db } from '@/lib/db'

interface DigestItem {
  title: string
  summary: string
  url: string
  score?: number | null
  tags: string[]
}

interface DigestJobDeps {
  generate: (items: DigestItem[]) => Promise<string>
  limit?: number
}

export async function runDigestJob(deps: DigestJobDeps): Promise<void> {
  const limit = deps.limit ?? 30
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)

  const items = await db.item.findMany({
    where: {
      aiStatus: 'DONE',
      fetchedAt: { gte: since },
    },
    orderBy: { score: 'desc' },
    take: limit,
    include: { tags: true },
  })

  if (items.length === 0) {
    console.log('[digest-job] no DONE items in last 24h, skipping')
    return
  }

  const digestItems: DigestItem[] = items.map((item) => ({
    title: item.title,
    summary: item.summary ?? '',
    url: item.url,
    score: item.score,
    tags: item.tags.map((t) => t.name),
  }))

  const content = await deps.generate(digestItems)

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  await db.digest.upsert({
    where: { date: today },
    update: { content, itemCount: items.length },
    create: { date: today, content, itemCount: items.length },
  })

  console.log(`[digest-job] created digest for ${today.toISOString().slice(0, 10)}, ${items.length} items`)
}
