import { describe, expect, it } from 'vitest'
import { createSourceSchema, patchSourceSchema, testSourceSchema } from './schema'

describe('source schemas', () => {
  it('accepts custom RSS source with URL', () => {
    const result = createSourceSchema.safeParse({
      type: 'RSS',
      name: 'Example',
      url: 'https://example.com/feed.xml',
      config: { tier: 'CORE', language: 'en' },
    })
    expect(result.success).toBe(true)
  })

  it('rejects RSS source without URL', () => {
    const result = createSourceSchema.safeParse({ type: 'RSS', name: 'Broken' })
    expect(result.success).toBe(false)
  })

  it('accepts template creation', () => {
    expect(createSourceSchema.safeParse({ templateKey: 'google-ai-blog' }).success).toBe(true)
  })

  it('accepts Reddit config', () => {
    const result = createSourceSchema.safeParse({
      type: 'REDDIT',
      name: 'r/LocalLLaMA',
      config: { subreddit: 'LocalLLaMA', tier: 'EXPLORE' },
    })
    expect(result.success).toBe(true)
  })

  it('allows patching config and nullable URL', () => {
    const result = patchSourceSchema.safeParse({
      url: null,
      config: { githubLanguage: 'typescript', tier: 'EXPLORE' },
    })
    expect(result.success).toBe(true)
  })

  it('accepts unsaved test payload', () => {
    expect(testSourceSchema.safeParse({
      type: 'RSS',
      name: 'Test',
      url: 'https://example.com/feed.xml',
    }).success).toBe(true)
  })
})
