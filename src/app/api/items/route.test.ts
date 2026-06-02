import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/lib/db'
import { resetDb } from '@/test/db'
import { GET } from './route'

async function makeRequest(search: string) {
  return GET(new Request(`http://localhost/api/items${search}`))
}

describe('GET /api/items', () => {
  beforeEach(resetDb)

  it('returns empty list with meta', async () => {
    const res = await makeRequest('')
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data).toEqual([])
    expect(body.meta.total).toBe(0)
    expect(body.meta.page).toBe(1)
    expect(body.meta.limit).toBe(20)
  })

  it('returns items with default pagination', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    await db.item.createMany({
      data: [
        { sourceId: source.id, title: 'Item 1', url: 'https://example.com/1', dedupeKey: 'key1' },
        { sourceId: source.id, title: 'Item 2', url: 'https://example.com/2', dedupeKey: 'key2' },
      ],
    })
    const res = await makeRequest('?page=1&limit=20')
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data).toHaveLength(2)
    expect(body.meta.total).toBe(2)
  })

  it('filters unread items', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    await db.item.createMany({
      data: [
        { sourceId: source.id, title: 'Read Item', url: 'https://example.com/1', dedupeKey: 'key1', isRead: true },
        { sourceId: source.id, title: 'Unread Item', url: 'https://example.com/2', dedupeKey: 'key2', isRead: false },
      ],
    })
    const res = await makeRequest('?filter=unread')
    const body = await res.json()
    expect(body.data).toHaveLength(1)
    expect(body.data[0].title).toBe('Unread Item')
  })

  it('filters starred items', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    await db.item.createMany({
      data: [
        { sourceId: source.id, title: 'Starred', url: 'https://example.com/1', dedupeKey: 'key1', isStarred: true },
        { sourceId: source.id, title: 'Not Starred', url: 'https://example.com/2', dedupeKey: 'key2' },
      ],
    })
    const res = await makeRequest('?filter=starred')
    const body = await res.json()
    expect(body.data).toHaveLength(1)
    expect(body.data[0].title).toBe('Starred')
  })

  it('filters by tag', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    const tag = await db.tag.create({ data: { name: 'LLM' } })
    const item = await db.item.create({
      data: {
        sourceId: source.id,
        title: 'LLM Article',
        url: 'https://example.com/1',
        dedupeKey: 'key1',
        tags: { connect: [{ id: tag.id }] },
      },
    })
    await db.item.create({
      data: {
        sourceId: source.id,
        title: 'Other Article',
        url: 'https://example.com/2',
        dedupeKey: 'key2',
      },
    })
    const res = await makeRequest('?tag=LLM')
    const body = await res.json()
    expect(body.data).toHaveLength(1)
    expect(body.data[0].id).toBe(item.id)
  })

  it('filters by search query in title', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    await db.item.createMany({
      data: [
        { sourceId: source.id, title: 'GPT-4 release', url: 'https://example.com/1', dedupeKey: 'key1' },
        { sourceId: source.id, title: 'Random news', url: 'https://example.com/2', dedupeKey: 'key2' },
      ],
    })
    const res = await makeRequest('?q=GPT')
    const body = await res.json()
    expect(body.data).toHaveLength(1)
    expect(body.data[0].title).toBe('GPT-4 release')
  })

  it('clamps limit to max 50', async () => {
    const res = await makeRequest('?limit=200')
    const body = await res.json()
    expect(body.meta.limit).toBe(50)
  })

  it('returns 400 for invalid page', async () => {
    const res = await makeRequest('?page=0')
    expect(res.status).toBe(400)
  })
})
