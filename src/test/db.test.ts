import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '@/lib/db'
import { resetDb } from './db'

describe('db integration', () => {
  beforeEach(resetDb)

  it('creates and reads a source', async () => {
    const s = await db.source.create({
      data: { type: 'RSS', name: 'Test', url: 'https://example.com/feed' },
    })
    const found = await db.source.findUnique({ where: { id: s.id } })
    expect(found?.name).toBe('Test')
  })
})
