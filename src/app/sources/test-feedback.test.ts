import { describe, expect, it } from 'vitest'
import { failedTestFeedback, formatTestFeedback, pendingTestFeedback } from './test-feedback'

describe('source test feedback', () => {
  it('shows a visible pending message while a source is being tested', () => {
    expect(pendingTestFeedback()).toEqual({
      status: 'pending',
      message: '正在测试抓取...',
      detail: '正在连接来源并解析前 3 条内容。',
    })
  })

  it('summarizes a successful source test with item count and sample titles', () => {
    expect(formatTestFeedback({
      ok: true,
      itemCount: 2,
      samples: [
        { title: 'AI item 1', url: 'https://example.com/1' },
        { title: 'AI item 2', url: 'https://example.com/2' },
      ],
    })).toEqual({
      status: 'success',
      message: '测试成功，抓到 2 条',
      detail: 'AI item 1 / AI item 2',
    })
  })

  it('summarizes a failed source test with diagnostic type', () => {
    expect(formatTestFeedback({
      ok: false,
      itemCount: 0,
      samples: [],
      diagnostic: { code: 'HTTP', message: 'HTTP 403 Forbidden' },
    })).toEqual({
      status: 'failure',
      message: '测试失败：HTTP 403 Forbidden',
      detail: '诊断类型：HTTP',
    })
  })

  it('summarizes API failures that happen before the fetcher returns', () => {
    expect(failedTestFeedback('测试失败：Source not found')).toEqual({
      status: 'failure',
      message: '测试失败：Source not found',
      detail: undefined,
    })
  })
})
