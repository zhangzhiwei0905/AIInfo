import { z } from 'zod'
import { CONTROLLED_TAGS } from './tags'

const rawSchema = z.object({
  summary: z.string().min(1),
  tags: z.array(z.string()).default([]),
})

export interface AiResult {
  summary: string
  tags: string[]
}

export function parseAiResponse(jsonString: string): AiResult {
  const parsed = rawSchema.parse(JSON.parse(jsonString))
  const allowed = new Set<string>(CONTROLLED_TAGS)
  return {
    summary: parsed.summary,
    tags: parsed.tags.filter((t) => allowed.has(t)),
  }
}
