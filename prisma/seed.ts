import { config } from 'dotenv'
config()

import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const db = new PrismaClient({ adapter })

const DEFAULT_SOURCES = [
  { type: 'RSS' as const, name: 'OpenAI Blog', url: 'https://openai.com/blog/rss.xml' },
  { type: 'RSS' as const, name: 'Anthropic News', url: 'https://www.anthropic.com/rss.xml' },
  { type: 'RSS' as const, name: 'Google AI Blog', url: 'https://blog.google/technology/ai/rss/' },
  { type: 'RSS' as const, name: 'Hugging Face Blog', url: 'https://huggingface.co/blog/feed.xml' },
  { type: 'GITHUB_TRENDING' as const, name: 'GitHub Trending (AI)', url: null },
  { type: 'HACKERNEWS' as const, name: 'Hacker News', url: null },
  { type: 'REDDIT' as const, name: 'r/MachineLearning', url: null },
  { type: 'REDDIT' as const, name: 'r/LocalLLaMA', url: null },
]

async function main() {
  console.log('Seeding default sources...')
  for (const source of DEFAULT_SOURCES) {
    const exists = await db.source.findFirst({ where: { name: source.name } })
    if (!exists) {
      await db.source.create({ data: source })
      console.log(`  + ${source.name}`)
    } else {
      console.log(`  ~ ${source.name} (already exists)`)
    }
  }
  console.log('Done.')
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect())
