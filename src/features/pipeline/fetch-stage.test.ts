import { describe, it, expect, beforeEach, vi } from 'vitest'
import { db } from '@/lib/db'
import { resetDb } from '@/test/db'
import { DiagnosticError } from '@/features/sources/diagnostics'
import { runFetchStage } from './fetch-stage'

describe('runFetchStage', () => {
  beforeEach(resetDb)

  it('persists items from a successful fetcher', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Good Source', url: 'https://example.com/feed' },
    })
    const mockFetcher = { fetch: vi.fn().mockResolvedValue([
      { title: 'Test Item', url: 'https://example.com/item1' },
    ])}
    const getFetcher = vi.fn().mockReturnValue(mockFetcher)

    await runFetchStage([source], { getFetcher })

    const items = await db.item.findMany({ where: { sourceId: source.id } })
    expect(items).toHaveLength(1)
    expect(items[0].title).toBe('Test Item')
  })

  it('updates lastFetchedAt on success', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Good Source', url: 'https://example.com/feed' },
    })
    const mockFetcher = { fetch: vi.fn().mockResolvedValue([]) }
    await runFetchStage([source], { getFetcher: vi.fn().mockReturnValue(mockFetcher) })

    const updated = await db.source.findUnique({ where: { id: source.id } })
    expect(updated?.lastFetchedAt).toBeInstanceOf(Date)
    expect(updated?.lastError).toBeNull()
  })

  it('records lastError on failure but does not throw', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Bad Source', url: 'https://example.com/feed' },
    })
    const getFetcher = vi.fn().mockReturnValue({
      fetch: vi.fn().mockRejectedValue(new Error('network error')),
    })

    await expect(runFetchStage([source], { getFetcher })).resolves.not.toThrow()

    const updated = await db.source.findUnique({ where: { id: source.id } })
    expect(updated?.lastError).toContain('[NETWORK]')
    expect(updated?.lastError).toContain('network error')
  })


  it('preserves diagnostic error codes on failure', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Bad Source', url: 'https://example.com/feed' },
    })
    const getFetcher = vi.fn().mockReturnValue({
      fetch: vi.fn().mockRejectedValue(new DiagnosticError('PARSE', 'Invalid feed')),
    })

    await runFetchStage([source], { getFetcher })

    const updated = await db.source.findUnique({ where: { id: source.id } })
    expect(updated?.lastError).toBe('[PARSE] Invalid feed')
  })

  it('processes good source even when another source fails', async () => {
    const goodSource = await db.source.create({
      data: { type: 'RSS', name: 'Good', url: 'https://good.com/feed' },
    })
    const badSource = await db.source.create({
      data: { type: 'HACKERNEWS', name: 'Bad', url: null },
    })
    const getFetcher = vi.fn().mockImplementation((type: string) => ({
      fetch: type === 'RSS'
        ? vi.fn().mockResolvedValue([{ title: 'Good Item', url: 'https://good.com/1' }])
        : vi.fn().mockRejectedValue(new Error('fail')),
    }))

    await runFetchStage([goodSource, badSource], { getFetcher })

    const items = await db.item.findMany({ where: { sourceId: goodSource.id } })
    expect(items).toHaveLength(1)
  })
})
