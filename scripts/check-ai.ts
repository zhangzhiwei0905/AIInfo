import { config } from 'dotenv'
config()

async function main() {
  const { db } = await import('../src/lib/db')
  const done = await db.item.count({ where: { aiStatus: 'DONE' } })
  const pending = await db.item.count({ where: { aiStatus: 'PENDING' } })
  const failed = await db.item.count({ where: { aiStatus: 'FAILED' } })
  console.log(`AI status: DONE=${done}, PENDING=${pending}, FAILED=${failed}`)

  const samples = await db.item.findMany({
    where: { aiStatus: 'DONE' },
    include: { tags: true },
    take: 5,
    orderBy: { fetchedAt: 'desc' },
  })
  console.log('\nSample processed items:')
  for (const item of samples) {
    console.log(`\n  [${item.tags.map(t => t.name).join(', ') || '(no tags)'}] ${item.title}`)
    console.log(`  ${item.summary?.slice(0, 100)}...`)
  }
  await db.$disconnect()
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
