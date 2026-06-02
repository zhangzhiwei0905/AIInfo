import type { TestResult } from './types'

export type SourceTestFeedback = {
  status: 'pending' | 'success' | 'failure'
  message: string
  detail?: string
}

export function pendingTestFeedback(): SourceTestFeedback {
  return {
    status: 'pending',
    message: '正在测试抓取...',
    detail: '正在连接来源并解析前 3 条内容。',
  }
}

export function formatTestFeedback(result: TestResult): SourceTestFeedback {
  if (!result.ok) {
    return {
      status: 'failure',
      message: `测试失败：${result.diagnostic?.message ?? '来源暂时不可用'}`,
      detail: result.diagnostic?.code ? `诊断类型：${result.diagnostic.code}` : undefined,
    }
  }

  const sampleTitles = result.samples.map((sample) => sample.title).filter(Boolean)
  return {
    status: 'success',
    message: `测试成功，抓到 ${result.itemCount} 条`,
    detail: sampleTitles.length > 0 ? sampleTitles.join(' / ') : '该来源可访问，但没有可展示的标题样例。',
  }
}

export function failedTestFeedback(message: string, detail?: string): SourceTestFeedback {
  return {
    status: 'failure',
    message,
    detail,
  }
}
