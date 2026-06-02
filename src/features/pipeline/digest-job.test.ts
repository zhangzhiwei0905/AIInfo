import { describe, it, expect, beforeEach, vi } from 'vitest'
import { db } from '@/lib/db'
import { resetDb } from '@/test/db'
import { runDigestJob } from './digest-job'

describe('runDigestJob', () => {
  beforeEach(resetDb)

  it('creates a digest from recent DONE items', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    // Create DONE items with recent fetchedAt
    for (let i = 0; i < 3; i++) {
      await db.item.create({
        data: {
          sourceId: source.id,
          title: `Item ${i}`,
          url: `https://example.com/${i}`,
          dedupeKey: `digest-key-${i}`,
          aiStatus: 'DONE',
          summary: `摘要 ${i}`,
          score: (3 - i) * 100,
        },
      })
    }

    const mockGenerate = vi.fn().mockResolvedValue('## 🔥 重点\n- Item 0\n')
    await runDigestJob({ generate: mockGenerate })

    expect(mockGenerate).toHaveBeenCalledOnce()
    const digest = await db.digest.findFirst()
    expect(digest?.content).toContain('🔥')
    expect(digest?.itemCount).toBe(3)
  })

  it('upserts digest for the same date (re-run overwrites)', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    await db.item.create({
      data: {
        sourceId: source.id,
        title: 'Item',
        url: 'https://example.com/x',
        dedupeKey: 'digest-upsert-key',
        aiStatus: 'DONE',
        summary: '摘要',
      },
    })

    const mockGenerate = vi.fn()
      .mockResolvedValueOnce('First run')
      .mockResolvedValueOnce('Second run')

    await runDigestJob({ generate: mockGenerate })
    await runDigestJob({ generate: mockGenerate })

    const digests = await db.digest.findMany()
    expect(digests).toHaveLength(1)
    expect(digests[0].content).toBe('Second run')
  })

  it('does not call generate if no DONE items', async () => {
    const mockGenerate = vi.fn()
    await runDigestJob({ generate: mockGenerate })
    expect(mockGenerate).not.toHaveBeenCalled()
  })
})
