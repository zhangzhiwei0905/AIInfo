import { afterEach, describe, expect, it, vi } from 'vitest'
import { POST } from './route'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('POST /api/sources/test', () => {
  it('tests an unsaved source successfully', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      text: vi.fn().mockResolvedValue(`
        <rss version="2.0">
          <channel>
            <title>Feed</title>
            <description>Feed</description>
            <link>https://example.com</link>
            <item><title>AI item</title><link>https://example.com/1</link></item>
          </channel>
        </rss>
      `),
    }))

    const res = await POST(new Request('http://localhost/api/sources/test', {
      method: 'POST',
      body: JSON.stringify({ type: 'RSS', name: 'Example', url: 'https://example.com/feed.xml' }),
      headers: { 'content-type': 'application/json' },
    }))
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.ok).toBe(true)
    expect(body.data.itemCount).toBe(1)
    expect(body.data.samples[0].title).toBe('AI item')
  })

  it('returns diagnostics for an unsaved source failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      text: vi.fn().mockResolvedValue('blocked'),
    }))

    const res = await POST(new Request('http://localhost/api/sources/test', {
      method: 'POST',
      body: JSON.stringify({ type: 'RSS', name: 'Example', url: 'https://example.com/feed.xml' }),
      headers: { 'content-type': 'application/json' },
    }))
    const body = await res.json()
    expect(body.data.ok).toBe(false)
    expect(body.data.diagnostic.code).toBe('HTTP')
  })
})
