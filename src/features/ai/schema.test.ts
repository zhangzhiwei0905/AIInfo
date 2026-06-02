import { describe, it, expect } from 'vitest'
import { parseAiResponse } from './schema'

describe('parseAiResponse', () => {
  it('parses valid response', () => {
    const result = parseAiResponse('{"summary":"这是测试摘要","tags":["LLM","开源"]}')
    expect(result.summary).toBe('这是测试摘要')
    expect(result.tags).toEqual(['LLM', '开源'])
  })
  it('drops tags not in controlled set', () => {
    const result = parseAiResponse('{"summary":"摘要","tags":["LLM","unknown-tag","随意标签"]}')
    expect(result.tags).toEqual(['LLM'])
  })
  it('returns empty tags when none match controlled set', () => {
    const result = parseAiResponse('{"summary":"摘要","tags":["foo","bar"]}')
    expect(result.tags).toEqual([])
  })
  it('throws on invalid JSON', () => {
    expect(() => parseAiResponse('not json')).toThrow()
  })
  it('throws on missing summary', () => {
    expect(() => parseAiResponse('{"tags":["LLM"]}')).toThrow()
  })
  it('defaults to empty tags if field missing', () => {
    const result = parseAiResponse('{"summary":"摘要"}')
    expect(result.tags).toEqual([])
  })
})
