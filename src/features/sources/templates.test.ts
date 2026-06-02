import { describe, expect, it } from 'vitest'
import { SOURCE_TEMPLATES, createSourceDataFromTemplate, getTemplateByKey } from './templates'

describe('SOURCE_TEMPLATES', () => {
  it('has unique keys', () => {
    const keys = SOURCE_TEMPLATES.map((t) => t.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('includes balanced core English and Chinese sources', () => {
    const core = SOURCE_TEMPLATES.filter((t) => t.tier === 'CORE')
    expect(core.some((t) => t.language === 'en')).toBe(true)
    expect(core.some((t) => t.language === 'zh')).toBe(true)
  })

  it('keeps community sources in explore tier', () => {
    const community = SOURCE_TEMPLATES.filter((t) => t.channel === 'COMMUNITY')
    expect(community.length).toBeGreaterThan(0)
    expect(community.every((t) => t.tier === 'EXPLORE')).toBe(true)
  })

  it('creates source data from an RSS template', () => {
    const data = createSourceDataFromTemplate('google-ai-blog')
    expect(data).toMatchObject({
      type: 'RSS',
      name: 'Google AI Blog',
      url: 'https://blog.google/technology/ai/rss/',
      enabled: true,
    })
    expect(data.config).toMatchObject({ tier: 'CORE', channel: 'OFFICIAL', templateKey: 'google-ai-blog' })
  })

  it('throws for unknown template keys', () => {
    expect(() => getTemplateByKey('missing')).toThrow('Unknown source template')
  })
})
