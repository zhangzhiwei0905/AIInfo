import { describe, it, expect, vi, beforeEach } from 'vitest'
import { resetDb } from '@/test/db'
import { POST } from './route'

vi.mock('@/features/pipeline/run', () => ({
  runPipeline: vi.fn().mockResolvedValue(undefined),
}))

describe('POST /api/cron', () => {
  beforeEach(resetDb)

  it('triggers pipeline and returns triggered: true', async () => {
    const res = await POST(new Request('http://localhost/api/cron', { method: 'POST' }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.data.triggered).toBe(true)
  })
})
