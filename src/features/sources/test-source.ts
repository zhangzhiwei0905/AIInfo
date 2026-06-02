import type { Source } from '@prisma/client'
import type { Fetcher } from '@/features/fetchers/types'
import { diagnosticFromUnknown, type SourceDiagnostic } from './diagnostics'

export interface TestSourceDeps {
  getFetcher: (type: string) => Fetcher
}

export interface TestSourceResult {
  ok: boolean
  itemCount: number
  samples: Array<{ title: string; url: string }>
  diagnostic?: SourceDiagnostic
}

export async function testSource(source: Source, deps: TestSourceDeps): Promise<TestSourceResult> {
  try {
    const fetcher = deps.getFetcher(source.type)
    const items = await fetcher.fetch(source)
    return {
      ok: true,
      itemCount: items.length,
      samples: items.slice(0, 3).map((item) => ({ title: item.title, url: item.url })),
    }
  } catch (err) {
    return {
      ok: false,
      itemCount: 0,
      samples: [],
      diagnostic: diagnosticFromUnknown(err),
    }
  }
}
