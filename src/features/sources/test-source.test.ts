import { describe, expect, it, vi } from 'vitest'
import { DiagnosticError } from './diagnostics'
import { testSource } from './test-source'

describe('testSource', () => {
  it('returns samples without persisting items', async () => {
    const fetcher = { fetch: vi.fn().mockResolvedValue([
      { title: 'First', url: 'https://example.com/1' },
      { title: 'Second', url: 'https://example.com/2' },
      { title: 'Third', url: 'https://example.com/3' },
      { title: 'Fourth', url: 'https://example.com/4' },
    ]) }
    const result = await testSource(
      { type: 'RSS', name: 'Example', url: 'https://example.com/feed', config: null } as never,
      { getFetcher: vi.fn().mockReturnValue(fetcher) },
    )
    expect(result).toEqual({
      ok: true,
      itemCount: 4,
      samples: [
        { title: 'First', url: 'https://example.com/1' },
        { title: 'Second', url: 'https://example.com/2' },
        { title: 'Third', url: 'https://example.com/3' },
      ],
    })
  })

  it('returns diagnostic on failure', async () => {
    const fetcher = { fetch: vi.fn().mockRejectedValue(new DiagnosticError('HTTP', 'HTTP 403 Forbidden')) }
    const result = await testSource(
      { type: 'RSS', name: 'Example', url: 'https://example.com/feed', config: null } as never,
      { getFetcher: vi.fn().mockReturnValue(fetcher) },
    )
    expect(result.ok).toBe(false)
    expect(result.diagnostic?.code).toBe('HTTP')
  })
})
