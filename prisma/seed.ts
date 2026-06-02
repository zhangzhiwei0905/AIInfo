import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()

const DEFAULT_SOURCES = [
  // RSS feeds
  { type: 'RSS' as const, name: 'OpenAI Blog', url: 'https://openai.com/blog/rss.xml' },
  { type: 'RSS' as const, name: 'Anthropic News', url: 'https://www.anthropic.com/rss.xml' },
  { type: 'RSS' as const, name: 'Google AI Blog', url: 'https://blog.google/technology/ai/rss/' },
  { type: 'RSS' as const, name: 'Hugging Face Blog', url: 'https://huggingface.co/blog/feed.xml' },
  { type: 'RSS' as const, name: 'MIT Tech Review AI', url: 'https://www.technologyreview.com/feed/' },
  // GitHub Trending
  { type: 'GITHUB_TRENDING' as const, name: 'GitHub Trending (AI)', url: null },
  // Hacker News
  { type: 'HACKERNEWS' as const, name: 'Hacker News', url: null },
  // Reddit
  { type: 'REDDIT' as const, name: 'r/MachineLearning', url: null, config: { subreddit: 'MachineLearning' } },
  { type: 'REDDIT' as const, name: 'r/LocalLLaMA', url: null, config: { subreddit: 'LocalLLaMA' } },
]

async function main() {
  console.log('Seeding default sources...')
  for (const source of DEFAULT_SOURCES) {
    const { config, ...data } = source as typeof source & { config?: Record<string, string> }
    await db.source.upsert({
      where: { id: `seed-${data.name.toLowerCase().replace(/\W+/g, '-')}` } as { id: string },
      update: {},
      create: { ...data, ...(config ? { config } : {}) },
    }).catch(async () => {
      // If upsert by generated id fails, just create if name doesn't exist
      const exists = await db.source.findFirst({ where: { name: data.name } })
      if (!exists) {
        await db.source.create({ data: { ...data, ...(config ? { config } : {}) } })
        console.log(`  + ${data.name}`)
      } else {
        console.log(`  ~ ${data.name} (already exists)`)
      }
    })
  }
  console.log('Done.')
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect())
