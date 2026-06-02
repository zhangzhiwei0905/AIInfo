import type { Source } from '@prisma/client'
import { db } from '@/lib/db'
import type { Fetcher } from '@/features/fetchers/types'
import { diagnosticFromUnknown, encodeDiagnostic } from '@/features/sources/diagnostics'
import { persistItems } from './persist'

interface FetchStageDeps {
  getFetcher: (type: string) => Fetcher
}

async function fetchSource(source: Source, deps: FetchStageDeps): Promise<void> {
  try {
    const fetcher = deps.getFetcher(source.type)
    const rawItems = await fetcher.fetch(source)
    await persistItems(source, rawItems)
    await db.source.update({
      where: { id: source.id },
      data: { lastFetchedAt: new Date(), lastError: null },
    })
  } catch (err) {
    const diagnostic = diagnosticFromUnknown(err)
    await db.source.update({
      where: { id: source.id },
      data: { lastError: encodeDiagnostic(diagnostic) },
    })
  }
}

export async function runFetchStage(
  sources: Source[],
  deps: FetchStageDeps,
): Promise<void> {
  const enabled = sources.filter((s) => s.enabled)
  await Promise.allSettled(enabled.map((s) => fetchSource(s, deps)))
}
