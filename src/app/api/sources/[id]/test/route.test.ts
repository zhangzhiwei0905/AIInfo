import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db'
import { resetDb } from '@/test/db'
import { POST } from './route'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('POST /api/sources/[id]/test', () => {
  beforeEach(resetDb)

  it('tests a saved source successfully', async () => {
    const source = await db.source.create({
      data: { type: 'RSS', name: 'Example', url: 'https://example.com/feed.xml' },
    })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      text: vi.fn().mockResolvedValue(`
        <rss version="2.0">
          <channel>
            <title>Feed</title>
            <description>Feed</description>
            <link>https://example.com</link>
            <item><title>Saved item</title><link>https://example.com/1</link></item>
          </channel>
        </rss>
      `),
    }))

    const res = await POST(
      new Request(`http://localhost/api/sources/${source.id}/test`, { method: 'POST' }),
      { params: Promise.resolve({ id: source.id }) },
    )
    const body = await res.json()
    expect(body.data.ok).toBe(true)
    expect(body.data.samples[0].title).toBe('Saved item')
  })

  it('returns 404 for missing saved source', async () => {
    const res = await POST(
      new Request('http://localhost/api/sources/missing/test', { method: 'POST' }),
      { params: Promise.resolve({ id: 'missing' }) },
    )
    expect(res.status).toBe(404)
  })
})
