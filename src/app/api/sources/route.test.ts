import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/lib/db'
import { resetDb } from '@/test/db'
import { GET, POST } from './route'

describe('GET /api/sources', () => {
  beforeEach(resetDb)

  it('returns empty list', async () => {
    const res = await GET(new Request('http://localhost/api/sources'))
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data).toEqual([])
  })

  it('returns all sources with details', async () => {
    await db.source.createMany({
      data: [
        { type: 'RSS', name: 'OpenAI Blog', url: 'https://openai.com/blog/rss' },
        { type: 'HACKERNEWS', name: 'Hacker News', url: null },
      ],
    })
    const res = await GET(new Request('http://localhost/api/sources'))
    const body = await res.json()
    expect(body.data).toHaveLength(2)
    expect(body.data[0]).toHaveProperty('lastFetchedAt')
    expect(body.data[0]).toHaveProperty('lastError')
  })
})

describe('POST /api/sources', () => {
  beforeEach(resetDb)

  it('creates a new RSS source', async () => {
    const res = await POST(
      new Request('http://localhost/api/sources', {
        method: 'POST',
        body: JSON.stringify({ type: 'RSS', name: 'Test Blog', url: 'https://blog.example.com/feed' }),
        headers: { 'content-type': 'application/json' },
      }),
    )
    expect(res.status).toBe(201)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.name).toBe('Test Blog')
    expect(body.data.type).toBe('RSS')
    const count = await db.source.count()
    expect(count).toBe(1)
  })


  it('creates a source from template', async () => {
    const res = await POST(new Request('http://localhost/api/sources', {
      method: 'POST',
      body: JSON.stringify({ templateKey: 'google-ai-blog' }),
      headers: { 'content-type': 'application/json' },
    }))
    const body = await res.json()
    expect(res.status).toBe(201)
    expect(body.data.name).toBe('Google AI Blog')
    expect(body.data.config.templateKey).toBe('google-ai-blog')
  })

  it('creates a source with config metadata', async () => {
    const res = await POST(new Request('http://localhost/api/sources', {
      method: 'POST',
      body: JSON.stringify({
        type: 'RSS',
        name: 'Custom',
        url: 'https://example.com/feed.xml',
        config: { tier: 'EXPLORE', language: 'zh' },
      }),
      headers: { 'content-type': 'application/json' },
    }))
    const body = await res.json()
    expect(body.data.config.tier).toBe('EXPLORE')
  })

  it('returns 400 for invalid body', async () => {
    const res = await POST(
      new Request('http://localhost/api/sources', {
        method: 'POST',
        body: JSON.stringify({ name: 'Missing type' }),
        headers: { 'content-type': 'application/json' },
      }),
    )
    expect(res.status).toBe(400)
  })
})
