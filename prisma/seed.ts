import { config } from 'dotenv'
config()

import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const db = new PrismaClient({ adapter })

const DEFAULT_SOURCES = [
  {
    type: 'RSS' as const,
    name: 'OpenAI Blog',
    url: 'https://openai.com/blog/rss.xml',
    config: { tier: 'CORE', channel: 'OFFICIAL', language: 'en', category: 'company' },
  },
  {
    type: 'RSS' as const,
    name: 'Anthropic News',
    url: 'https://www.anthropic.com/rss.xml',
    enabled: false,
    config: { tier: 'CORE', channel: 'OFFICIAL', language: 'en', category: 'company', notes: 'Disabled by default until a stable feed is verified.' },
  },
  {
    type: 'RSS' as const,
    name: 'Google AI Blog',
    url: 'https://blog.google/technology/ai/rss/',
    config: { tier: 'CORE', channel: 'OFFICIAL', language: 'en', category: 'company', templateKey: 'google-ai-blog' },
  },
  {
    type: 'RSS' as const,
    name: 'Hugging Face Blog',
    url: 'https://huggingface.co/blog/feed.xml',
    config: { tier: 'CORE', channel: 'OFFICIAL', language: 'en', category: 'open_source', templateKey: 'hugging-face-blog' },
  },
  {
    type: 'GITHUB_TRENDING' as const,
    name: 'GitHub Trending (AI)',
    url: null,
    enabled: false,
    config: { tier: 'EXPLORE', channel: 'COMMUNITY', language: 'mixed', category: 'open_source', templateKey: 'github-trending' },
  },
  {
    type: 'HACKERNEWS' as const,
    name: 'Hacker News',
    url: null,
    config: { tier: 'EXPLORE', channel: 'COMMUNITY', language: 'en', category: 'community', templateKey: 'hacker-news-ai' },
  },
  {
    type: 'REDDIT' as const,
    name: 'r/MachineLearning',
    url: null,
    enabled: false,
    config: { tier: 'EXPLORE', channel: 'COMMUNITY', language: 'en', category: 'community', subreddit: 'MachineLearning' },
  },
  {
    type: 'REDDIT' as const,
    name: 'r/LocalLLaMA',
    url: null,
    enabled: false,
    config: { tier: 'EXPLORE', channel: 'COMMUNITY', language: 'en', category: 'community', subreddit: 'LocalLLaMA', templateKey: 'reddit-local-llama' },
  },
]

async function main() {
  console.log('Seeding default sources...')
  for (const source of DEFAULT_SOURCES) {
    const exists = await db.source.findFirst({ where: { name: source.name } })
    if (!exists) {
      await db.source.create({ data: source })
      console.log(`  + ${source.name}`)
    } else {
      await db.source.update({ where: { id: exists.id }, data: { config: source.config, enabled: source.enabled ?? exists.enabled } })
      console.log(`  ~ ${source.name} (updated metadata)`)
    }
  }
  console.log('Done.')
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect())
