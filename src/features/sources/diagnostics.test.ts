import { describe, expect, it } from 'vitest'
import {
  DiagnosticError,
  diagnosticFromUnknown,
  encodeDiagnostic,
  parseDiagnostic,
  suggestionForDiagnostic,
} from './diagnostics'

describe('source diagnostics', () => {
  it('encodes and parses diagnostic text', () => {
    const text = encodeDiagnostic({ code: 'HTTP', message: 'HTTP 403 Forbidden', rawError: 'Forbidden' })
    expect(text).toBe('[HTTP] HTTP 403 Forbidden\nForbidden')
    expect(parseDiagnostic(text)).toEqual({
      code: 'HTTP',
      message: 'HTTP 403 Forbidden',
      rawError: 'Forbidden',
    })
  })

  it('parses legacy errors as NETWORK diagnostics', () => {
    expect(parseDiagnostic('fetch failed')).toEqual({
      code: 'NETWORK',
      message: 'fetch failed',
      rawError: 'fetch failed',
    })
  })

  it('keeps DiagnosticError code and message', () => {
    const err = new DiagnosticError('PARSE', 'Invalid RSS', 'Attribute without value')
    expect(diagnosticFromUnknown(err)).toEqual({
      code: 'PARSE',
      message: 'Invalid RSS',
      rawError: 'Attribute without value',
    })
  })

  it('classifies AbortError as NETWORK', () => {
    const err = new DOMException('The operation was aborted', 'AbortError')
    expect(diagnosticFromUnknown(err).code).toBe('NETWORK')
  })

  it('provides actionable suggestions', () => {
    expect(suggestionForDiagnostic('CONFIG')).toContain('补全')
    expect(suggestionForDiagnostic('PARSE')).toContain('RSS')
  })
})
