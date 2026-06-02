import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/lib/db'
import { resetDb } from '@/test/db'
import { persistItems } from './persist'

describe('persistItems', () => {
  beforeEach(resetDb)

  it('inserts new items and returns count', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    const rawItems = [
      { title: 'Item 1', url: 'https://example.com/1' },
      { title: 'Item 2', url: 'https://example.com/2' },
    ]
    const result = await persistItems(source, rawItems)
    expect(result.inserted).toBe(2)
    const items = await db.item.findMany({ where: { sourceId: source.id } })
    expect(items).toHaveLength(2)
  })

  it('skips duplicate urls (same dedupeKey)', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    const rawItems = [{ title: 'Item 1', url: 'https://example.com/1?utm_source=test' }]
    await persistItems(source, rawItems)
    // Same URL after normalization
    const rawItems2 = [{ title: 'Item 1 again', url: 'https://example.com/1' }]
    const result = await persistItems(source, rawItems2)
    expect(result.inserted).toBe(0)
    const items = await db.item.findMany({ where: { sourceId: source.id } })
    expect(items).toHaveLength(1)
  })

  it('sets aiStatus to PENDING by default', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    await persistItems(source, [{ title: 'T', url: 'https://example.com/t' }])
    const item = await db.item.findFirst({ where: { sourceId: source.id } })
    expect(item?.aiStatus).toBe('PENDING')
  })
})
