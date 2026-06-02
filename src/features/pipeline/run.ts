import { db } from '@/lib/db'
import { getFetcher } from '@/features/fetchers/index'
import { processItem } from '@/features/ai/process'
import { runFetchStage } from './fetch-stage'
import { runAiStage } from './ai-stage'

let isRunning = false

export async function runPipeline(): Promise<void> {
  if (isRunning) {
    console.log('[pipeline] already running, skipping')
    return
  }
  isRunning = true
  console.log('[pipeline] start', new Date().toISOString())

  try {
    const sources = await db.source.findMany({ where: { enabled: true } })
    await runFetchStage(sources, { getFetcher })
    await runAiStage({ process: processItem })
  } finally {
    isRunning = false
    console.log('[pipeline] done', new Date().toISOString())
  }
}
