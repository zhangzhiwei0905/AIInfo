import type OpenAI from 'openai'
import { deepseek } from '@/lib/deepseek'
import { env } from '@/lib/env'
import { CONTROLLED_TAGS } from './tags'
import { parseAiResponse, type AiResult } from './schema'

const SYSTEM_PROMPT = `你是一个 AI 资讯助手。请根据给定文章标题和内容，完成以下两件事：
1. 用中文写 2-3 句话的简明摘要，抓住核心要点。
2. 从以下标签中选出最合适的（0-3 个）：${CONTROLLED_TAGS.join('、')}。

严格按照以下 JSON 格式返回，不要包含其他内容：
{"summary":"中文摘要内容","tags":["标签1","标签2"]}`

interface ItemInput {
  title: string
  rawContent?: string | null
  url: string
}

export async function processItem(item: ItemInput, client?: OpenAI): Promise<AiResult> {
  const c = client ?? deepseek()
  const model = env().DEEPSEEK_MODEL

  const response = await c.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `标题：${item.title}\n链接：${item.url}\n内容：${item.rawContent ?? '（无正文）'}`,
      },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.3,
  })

  const content = response.choices[0]?.message?.content ?? '{}'
  return parseAiResponse(content)
}
