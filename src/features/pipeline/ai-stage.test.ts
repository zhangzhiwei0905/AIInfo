import { describe, it, expect, beforeEach, vi } from 'vitest'
import { db } from '@/lib/db'
import { resetDb } from '@/test/db'
import { runAiStage } from './ai-stage'

describe('runAiStage', () => {
  beforeEach(resetDb)

  it('processes PENDING items and sets status to DONE', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    await db.item.create({
      data: {
        sourceId: source.id,
        title: 'Test Item',
        url: 'https://example.com/1',
        dedupeKey: 'key1',
        aiStatus: 'PENDING',
      },
    })

    const mockProcess = vi.fn().mockResolvedValue({ summary: '测试摘要', tags: ['LLM'] })
    await runAiStage({ process: mockProcess })

    const item = await db.item.findFirst({ where: { dedupeKey: 'key1' } })
    expect(item?.aiStatus).toBe('DONE')
    expect(item?.summary).toBe('测试摘要')
  })

  it('connects tags to items', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    await db.item.create({
      data: {
        sourceId: source.id,
        title: 'Test',
        url: 'https://example.com/2',
        dedupeKey: 'key2',
        aiStatus: 'PENDING',
      },
    })

    const mockProcess = vi.fn().mockResolvedValue({ summary: '摘要', tags: ['LLM', '开源'] })
    await runAiStage({ process: mockProcess })

    const item = await db.item.findFirst({
      where: { dedupeKey: 'key2' },
      include: { tags: true },
    })
    expect(item?.tags.map((t) => t.name).sort()).toEqual(['LLM', '开源'].sort())
  })

  it('sets FAILED status on error and records aiError', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    await db.item.create({
      data: {
        sourceId: source.id,
        title: 'Fail Item',
        url: 'https://example.com/3',
        dedupeKey: 'key3',
        aiStatus: 'PENDING',
      },
    })

    const mockProcess = vi.fn().mockRejectedValue(new Error('API timeout'))
    await runAiStage({ process: mockProcess })

    const item = await db.item.findFirst({ where: { dedupeKey: 'key3' } })
    expect(item?.aiStatus).toBe('FAILED')
    expect(item?.aiError).toContain('API timeout')
  })

  it('respects limit option', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    for (let i = 0; i < 5; i++) {
      await db.item.create({
        data: {
          sourceId: source.id,
          title: `Item ${i}`,
          url: `https://example.com/${i}`,
          dedupeKey: `key-limit-${i}`,
          aiStatus: 'PENDING',
        },
      })
    }

    const mockProcess = vi.fn().mockResolvedValue({ summary: '摘要', tags: [] })
    await runAiStage({ process: mockProcess, limit: 3 })

    expect(mockProcess).toHaveBeenCalledTimes(3)
  })
})
