import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/lib/db'
import { resetDb } from '@/test/db'
import { PATCH, DELETE } from './route'

async function createSource() {
  return db.source.create({
    data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
  })
}

describe('PATCH /api/sources/[id]', () => {
  beforeEach(resetDb)

  it('toggles enabled', async () => {
    const source = await createSource()
    const res = await PATCH(
      new Request(`http://localhost/api/sources/${source.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: false }),
        headers: { 'content-type': 'application/json' },
      }),
      { params: Promise.resolve({ id: source.id }) },
    )
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.enabled).toBe(false)
  })

  it('edits name and url', async () => {
    const source = await createSource()
    const res = await PATCH(
      new Request(`http://localhost/api/sources/${source.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: 'Updated', url: 'https://new.com/feed' }),
        headers: { 'content-type': 'application/json' },
      }),
      { params: Promise.resolve({ id: source.id }) },
    )
    const body = await res.json()
    expect(body.data.name).toBe('Updated')
  })


  it('edits source config', async () => {
    const source = await createSource()
    const res = await PATCH(
      new Request(`http://localhost/api/sources/${source.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ config: { tier: 'CORE', language: 'zh' } }),
        headers: { 'content-type': 'application/json' },
      }),
      { params: Promise.resolve({ id: source.id }) },
    )
    const body = await res.json()
    expect(body.data.config.tier).toBe('CORE')
  })

  it('returns 404 for missing source', async () => {
    const res = await PATCH(
      new Request('http://localhost/api/sources/nonexistent', {
        method: 'PATCH',
        body: JSON.stringify({ enabled: false }),
        headers: { 'content-type': 'application/json' },
      }),
      { params: Promise.resolve({ id: 'nonexistent' }) },
    )
    expect(res.status).toBe(404)
  })
})

describe('DELETE /api/sources/[id]', () => {
  beforeEach(resetDb)

  it('deletes a source', async () => {
    const source = await createSource()
    const res = await DELETE(
      new Request(`http://localhost/api/sources/${source.id}`, { method: 'DELETE' }),
      { params: Promise.resolve({ id: source.id }) },
    )
    const body = await res.json()
    expect(body.success).toBe(true)
    const count = await db.source.count()
    expect(count).toBe(0)
  })

  it('returns 404 for missing source', async () => {
    const res = await DELETE(
      new Request('http://localhost/api/sources/nonexistent', { method: 'DELETE' }),
      { params: Promise.resolve({ id: 'nonexistent' }) },
    )
    expect(res.status).toBe(404)
  })
})
