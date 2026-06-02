import type OpenAI from 'openai'
import { deepseek } from '@/lib/deepseek'
import { env } from '@/lib/env'

interface DigestItem {
  title: string
  summary: string
  url: string
  score?: number | null
  tags: string[]
}

export function buildDigestPrompt(items: DigestItem[]): string {
  const itemLines = items
    .map((item, i) =>
      `${i + 1}. 【${item.tags.join('/')}】${item.title}（热度:${item.score ?? 0}）\n   摘要：${item.summary}\n   链接：${item.url}`,
    )
    .join('\n\n')

  return `以下是今日 AI 资讯精选，请整理成一份每日简报。

要求：
- 用 Markdown 格式输出
- 按主题分组，使用以下分组（按需选用）：🔥 重点、📦 开源、📄 研究、🔧 产品、💡 其他
- 每条资讯保留原文链接
- 语言简洁，中文输出

资讯列表：
${itemLines}`
}

export async function generateDigest(items: DigestItem[], client?: OpenAI): Promise<string> {
  const c = client ?? deepseek()
  const model = env().DEEPSEEK_MODEL

  const response = await c.chat.completions.create({
    model,
    messages: [
      { role: 'user', content: buildDigestPrompt(items) },
    ],
    temperature: 0.5,
  })

  return response.choices[0]?.message?.content ?? ''
}
