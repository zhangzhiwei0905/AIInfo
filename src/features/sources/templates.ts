import type { Prisma } from '@prisma/client'

export type SourceTier = 'CORE' | 'EXPLORE'
export type SourceChannel = 'OFFICIAL' | 'THIRD_PARTY' | 'API' | 'COMMUNITY'
export type SourceLanguage = 'zh' | 'en' | 'mixed'
export type SourceCategory = 'company' | 'media' | 'research' | 'open_source' | 'community'
export type SourceTemplateType = 'RSS' | 'HACKERNEWS' | 'REDDIT' | 'GITHUB_TRENDING'

export interface SourceTemplate {
  key: string
  name: string
  tier: SourceTier
  type: SourceTemplateType
  channel: SourceChannel
  language: SourceLanguage
  category: SourceCategory
  url?: string
  urlTemplate?: string
  requiresUrl?: boolean
  enabledByDefault: boolean
  description: string
  config?: Record<string, unknown>
}

export const SOURCE_TEMPLATES: SourceTemplate[] = [
  {
    key: 'google-ai-blog',
    name: 'Google AI Blog',
    tier: 'CORE',
    type: 'RSS',
    channel: 'OFFICIAL',
    language: 'en',
    category: 'company',
    url: 'https://blog.google/technology/ai/rss/',
    enabledByDefault: true,
    description: 'Google AI announcements and technical updates.',
  },
  {
    key: 'hugging-face-blog',
    name: 'Hugging Face Blog',
    tier: 'CORE',
    type: 'RSS',
    channel: 'OFFICIAL',
    language: 'en',
    category: 'open_source',
    url: 'https://huggingface.co/blog/feed.xml',
    enabledByDefault: true,
    description: 'Open-source AI ecosystem updates from Hugging Face.',
  },
  {
    key: 'qbitai',
    name: '量子位',
    tier: 'CORE',
    type: 'RSS',
    channel: 'THIRD_PARTY',
    language: 'zh',
    category: 'media',
    requiresUrl: true,
    urlTemplate: 'https://rsshub.app/qbitai',
    enabledByDefault: false,
    description: '中文 AI 资讯核心媒体；如无官方 RSS，可配置 RSSHub/第三方 Feed 地址。',
  },
  {
    key: 'jiqizhixin',
    name: '机器之心',
    tier: 'CORE',
    type: 'RSS',
    channel: 'THIRD_PARTY',
    language: 'zh',
    category: 'media',
    requiresUrl: true,
    enabledByDefault: false,
    description: '中文 AI 技术与产业资讯；需配置可用 RSS/第三方 Feed 地址。',
  },
  {
    key: 'xinzhiyuan',
    name: '新智元',
    tier: 'CORE',
    type: 'RSS',
    channel: 'THIRD_PARTY',
    language: 'zh',
    category: 'media',
    requiresUrl: true,
    enabledByDefault: false,
    description: '中文 AI 新闻和前沿资讯；需配置可用 RSS/第三方 Feed 地址。',
  },
  {
    key: 'hacker-news-ai',
    name: 'Hacker News',
    tier: 'EXPLORE',
    type: 'HACKERNEWS',
    channel: 'COMMUNITY',
    language: 'en',
    category: 'community',
    enabledByDefault: true,
    description: 'Hacker News top stories filtered by AI-related keywords.',
  },
  {
    key: 'github-trending',
    name: 'GitHub Trending',
    tier: 'EXPLORE',
    type: 'GITHUB_TRENDING',
    channel: 'COMMUNITY',
    language: 'mixed',
    category: 'open_source',
    enabledByDefault: false,
    description: 'Open-source project trends; may be sensitive to GitHub page changes.',
  },
  {
    key: 'reddit-local-llama',
    name: 'r/LocalLLaMA',
    tier: 'EXPLORE',
    type: 'REDDIT',
    channel: 'COMMUNITY',
    language: 'en',
    category: 'community',
    enabledByDefault: false,
    description: 'Community discussions around local LLMs.',
    config: { subreddit: 'LocalLLaMA' },
  },
]

export function getTemplateByKey(key: string): SourceTemplate {
  const template = SOURCE_TEMPLATES.find((item) => item.key === key)
  if (!template) throw new Error(`Unknown source template: ${key}`)
  return template
}

export function createSourceDataFromTemplate(key: string): Prisma.SourceCreateInput {
  const template = getTemplateByKey(key)
  const config = {
    tier: template.tier,
    channel: template.channel,
    language: template.language,
    category: template.category,
    templateKey: template.key,
    ...(template.config ?? {}),
  }
  return {
    type: template.type,
    name: template.name,
    url: template.url ?? null,
    enabled: template.enabledByDefault && !template.requiresUrl,
    config,
  }
}
