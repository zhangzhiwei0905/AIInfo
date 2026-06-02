import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/lib/db'
import { resetDb } from '@/test/db'
import { PATCH } from './route'

describe('PATCH /api/items/[id]', () => {
  beforeEach(resetDb)

  async function createItem() {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    return db.item.create({
      data: {
        sourceId: source.id,
        title: 'Test Item',
        url: 'https://example.com/1',
        dedupeKey: 'key1',
      },
    })
  }

  it('marks item as read', async () => {
    const item = await createItem()
    const res = await PATCH(
      new Request(`http://localhost/api/items/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isRead: true }),
        headers: { 'content-type': 'application/json' },
      }),
      { params: Promise.resolve({ id: item.id }) },
    )
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.isRead).toBe(true)
    const updated = await db.item.findUnique({ where: { id: item.id } })
    expect(updated?.isRead).toBe(true)
  })

  it('toggles star', async () => {
    const item = await createItem()
    const res = await PATCH(
      new Request(`http://localhost/api/items/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isStarred: true }),
        headers: { 'content-type': 'application/json' },
      }),
      { params: Promise.resolve({ id: item.id }) },
    )
    const body = await res.json()
    expect(body.data.isStarred).toBe(true)
  })

  it('returns 400 for invalid body', async () => {
    const item = await createItem()
    const res = await PATCH(
      new Request(`http://localhost/api/items/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isRead: 'yes' }),
        headers: { 'content-type': 'application/json' },
      }),
      { params: Promise.resolve({ id: item.id }) },
    )
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.success).toBe(false)
  })

  it('returns 404 for missing item', async () => {
    const res = await PATCH(
      new Request(`http://localhost/api/items/nonexistent`, {
        method: 'PATCH',
        body: JSON.stringify({ isRead: true }),
        headers: { 'content-type': 'application/json' },
      }),
      { params: Promise.resolve({ id: 'nonexistent' }) },
    )
    expect(res.status).toBe(404)
  })
})
