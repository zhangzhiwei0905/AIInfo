import { describe, it, expect } from 'vitest'
import { normalizeUrl, dedupeKey } from './dedupe'

describe('normalizeUrl', () => {
  it('strips utm params', () => {
    expect(normalizeUrl('https://a.com/x?utm_source=hn&id=5'))
      .toBe('https://a.com/x?id=5')
  })
  it('strips fragments', () => {
    expect(normalizeUrl('https://a.com/x#section')).toBe('https://a.com/x')
  })
  it('lowercases host, keeps path case', () => {
    expect(normalizeUrl('https://A.COM/Path')).toBe('https://a.com/Path')
  })
  it('removes trailing slash', () => {
    expect(normalizeUrl('https://a.com/x/')).toBe('https://a.com/x')
  })
})

describe('dedupeKey', () => {
  it('is stable for equivalent urls', () => {
    expect(dedupeKey('https://a.com/x?utm_source=hn'))
      .toBe(dedupeKey('https://a.com/x'))
  })
  it('differs for different urls', () => {
    expect(dedupeKey('https://a.com/x')).not.toBe(dedupeKey('https://a.com/y'))
  })
})
