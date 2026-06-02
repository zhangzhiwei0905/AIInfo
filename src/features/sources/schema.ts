import { z } from 'zod'

export const sourceConfigSchema = z.object({
  tier: z.enum(['CORE', 'EXPLORE']).optional(),
  channel: z.enum(['OFFICIAL', 'THIRD_PARTY', 'API', 'COMMUNITY']).optional(),
  language: z.enum(['zh', 'en', 'mixed']).optional(),
  category: z.enum(['company', 'media', 'research', 'open_source', 'community']).optional(),
  templateKey: z.string().min(1).optional(),
  subreddit: z.string().min(1).optional(),
  githubLanguage: z.string().min(1).optional(),
  notes: z.string().optional(),
}).passthrough()

const customCreateSchema = z.object({
  type: z.enum(['RSS', 'GITHUB_TRENDING', 'HACKERNEWS', 'REDDIT']),
  name: z.string().min(1),
  url: z.string().url().optional().nullable(),
  config: sourceConfigSchema.optional(),
  enabled: z.boolean().optional(),
}).superRefine((value, ctx) => {
  if (value.type === 'RSS' && !value.url) {
    ctx.addIssue({ code: 'custom', path: ['url'], message: 'RSS sources require a URL' })
  }
})

const templateCreateSchema = z.object({
  templateKey: z.string().min(1),
  url: z.string().url().optional().nullable(),
  enabled: z.boolean().optional(),
})

export const createSourceSchema = z.union([templateCreateSchema, customCreateSchema])

export const patchSourceSchema = z.object({
  name: z.string().min(1).optional(),
  url: z.string().url().nullable().optional(),
  enabled: z.boolean().optional(),
  config: sourceConfigSchema.optional(),
})

export const testSourceSchema = customCreateSchema
