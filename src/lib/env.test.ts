import { describe, it, expect } from 'vitest'
import { parseEnv } from './env'

describe('parseEnv', () => {
  it('parses valid env', () => {
    const env = parseEnv({
      DATABASE_URL: 'postgresql://localhost:5432/airadar',
      DEEPSEEK_API_KEY: 'sk-test',
    })
    expect(env.DATABASE_URL).toContain('postgresql')
    expect(env.DEEPSEEK_API_KEY).toBe('sk-test')
  })

  it('throws on missing DATABASE_URL', () => {
    expect(() => parseEnv({ DEEPSEEK_API_KEY: 'sk-test' })).toThrow()
  })

  it('throws on missing DEEPSEEK_API_KEY', () => {
    expect(() => parseEnv({ DATABASE_URL: 'postgresql://x' })).toThrow()
  })
})
