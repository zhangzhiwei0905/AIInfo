import { describe, it, expect, vi } from 'vitest'
import { buildDigestPrompt, generateDigest } from './digest'

const sampleItems = [
  { title: 'GPT-5 Released', summary: 'OpenAI 发布了新一代 GPT-5 模型。', url: 'https://example.com/1', score: 500, tags: ['LLM', '产品'] },
  { title: 'Open Source LLM Beats GPT-4', summary: '一个开源模型在多项基准上超越 GPT-4。', url: 'https://example.com/2', score: 320, tags: ['LLM', '开源'] },
  { title: 'New AI Chip by Nvidia', summary: 'Nvidia 发布专为 AI 训练设计的新芯片。', url: 'https://example.com/3', score: 210, tags: ['芯片'] },
]

describe('buildDigestPrompt', () => {
  it('includes all item titles', () => {
    const prompt = buildDigestPrompt(sampleItems)
    expect(prompt).toContain('GPT-5 Released')
    expect(prompt).toContain('Open Source LLM Beats GPT-4')
    expect(prompt).toContain('New AI Chip by Nvidia')
  })
  it('includes original urls', () => {
    const prompt = buildDigestPrompt(sampleItems)
    expect(prompt).toContain('https://example.com/1')
  })
  it('requests grouped markdown output', () => {
    const prompt = buildDigestPrompt(sampleItems)
    expect(prompt).toContain('Markdown')
  })
})

describe('generateDigest', () => {
  it('returns markdown string from client', async () => {
    const mockClient = {
      chat: {
        completions: {
          create: vi.fn().mockResolvedValue({
            choices: [{ message: { content: '## 🔥 重点\n- GPT-5 发布\n' } }],
          }),
        },
      },
    }
    const result = await generateDigest(sampleItems, mockClient as any)
    expect(result).toContain('🔥')
    expect(typeof result).toBe('string')
  })
})
