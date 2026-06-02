import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/lib/db'
import { resetDb } from '@/test/db'
import { GET } from './route'

describe('GET /api/digest', () => {
  beforeEach(resetDb)

  it('returns null when no digest exists', async () => {
    const res = await GET(new Request('http://localhost/api/digest'))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data).toBeNull()
  })

  it('returns latest digest when no date specified', async () => {
    await db.digest.create({
      data: {
        date: new Date('2026-06-01'),
        content: '# Digest June 1',
        itemCount: 5,
      },
    })
    await db.digest.create({
      data: {
        date: new Date('2026-06-02'),
        content: '# Digest June 2',
        itemCount: 10,
      },
    })
    const res = await GET(new Request('http://localhost/api/digest'))
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.content).toBe('# Digest June 2')
  })

  it('returns digest for specific date', async () => {
    await db.digest.create({
      data: {
        date: new Date('2026-06-01'),
        content: '# June 1',
        itemCount: 5,
      },
    })
    await db.digest.create({
      data: {
        date: new Date('2026-06-02'),
        content: '# June 2',
        itemCount: 10,
      },
    })
    const res = await GET(new Request('http://localhost/api/digest?date=2026-06-01'))
    const body = await res.json()
    expect(body.data.content).toBe('# June 1')
  })

  it('returns null for date with no digest', async () => {
    const res = await GET(new Request('http://localhost/api/digest?date=2099-01-01'))
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data).toBeNull()
  })

  it('returns 400 for invalid date format', async () => {
    const res = await GET(new Request('http://localhost/api/digest?date=not-a-date'))
    expect(res.status).toBe(400)
  })
})
