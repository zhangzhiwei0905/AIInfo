import { describe, it, expect, vi } from 'vitest'
import { processItem } from './process'

const mockClient = {
  chat: {
    completions: {
      create: vi.fn().mockResolvedValue({
        choices: [{ message: { content: '{"summary":"测试摘要内容","tags":["LLM"]}' } }],
      }),
    },
  },
}

describe('processItem', () => {
  it('returns parsed summary and tags', async () => {
    const result = await processItem(
      { title: 'Test Title', rawContent: 'Test content', url: 'https://example.com' },
      mockClient as any,
    )
    expect(result.summary).toBe('测试摘要内容')
    expect(result.tags).toEqual(['LLM'])
  })

  it('calls the client with title and content', async () => {
    mockClient.chat.completions.create.mockClear()
    await processItem(
      { title: 'My Title', rawContent: 'My content', url: 'https://example.com' },
      mockClient as any,
    )
    expect(mockClient.chat.completions.create).toHaveBeenCalledOnce()
    const call = mockClient.chat.completions.create.mock.calls[0][0]
    expect(call.messages[1].content).toContain('My Title')
  })

  it('includes controlled tags in system prompt', async () => {
    mockClient.chat.completions.create.mockClear()
    await processItem(
      { title: 'T', rawContent: 'C', url: 'https://a.com' },
      mockClient as any,
    )
    const call = mockClient.chat.completions.create.mock.calls[0][0]
    expect(call.messages[0].content).toContain('LLM')
  })
})
