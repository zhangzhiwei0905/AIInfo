import { describe, it, expect } from 'vitest'
import { ok, fail } from './api'

describe('api envelope', () => {
  it('wraps success', () => {
    expect(ok({ a: 1 })).toEqual({ success: true, data: { a: 1 }, error: null })
  })
  it('wraps success with meta', () => {
    expect(ok([1], { total: 1, page: 1, limit: 20 })).toEqual({
      success: true, data: [1], error: null, meta: { total: 1, page: 1, limit: 20 },
    })
  })
  it('wraps failure', () => {
    expect(fail('boom')).toEqual({ success: false, data: null, error: 'boom' })
  })
})
