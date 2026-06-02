import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock dependencies before importing the module under test
vi.mock('@/lib/db', () => ({
  db: {
    source: { findMany: vi.fn().mockResolvedValue([]) },
  },
}))
vi.mock('@/features/fetchers/index', () => ({ getFetcher: vi.fn() }))
vi.mock('@/features/ai/process', () => ({ processItem: vi.fn() }))
vi.mock('./fetch-stage', () => ({ runFetchStage: vi.fn().mockResolvedValue(undefined) }))
vi.mock('./ai-stage', () => ({ runAiStage: vi.fn().mockResolvedValue(undefined) }))

describe('runPipeline', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('calls fetch stage then AI stage in order', async () => {
    const { runFetchStage } = await import('./fetch-stage')
    const { runAiStage } = await import('./ai-stage')
    const { runPipeline } = await import('./run')

    const order: string[] = []
    vi.mocked(runFetchStage).mockImplementation(async () => { order.push('fetch') })
    vi.mocked(runAiStage).mockImplementation(async () => { order.push('ai') })

    await runPipeline()
    expect(order).toEqual(['fetch', 'ai'])
  })
})
