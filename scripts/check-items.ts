import { config } from 'dotenv'
config()

async function main() {
  const { db } = await import('../src/lib/db')
  const total = await db.item.count()
  const bySource = await db.item.groupBy({
    by: ['sourceId'],
    _count: { id: true },
  })
  const sources = await db.source.findMany({ select: { id: true, name: true } })
  const nameMap = Object.fromEntries(sources.map((s) => [s.id, s.name]))
  console.log(`\nTotal items: ${total}\n`)
  for (const row of bySource) {
    console.log(`  ${nameMap[row.sourceId] ?? row.sourceId}: ${row._count.id}`)
  }
  await db.$disconnect()
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
