import { describe, expect, it } from 'vitest'
import { GET } from './route'

describe('GET /api/source-templates', () => {
  it('returns source templates', async () => {
    const res = await GET()
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.some((t: { key: string }) => t.key === 'google-ai-blog')).toBe(true)
  })
})
