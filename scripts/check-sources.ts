import { config } from 'dotenv'
config()

async function main() {
  const { db } = await import('../src/lib/db')
  const sources = await db.source.findMany({
    select: { name: true, lastFetchedAt: true, lastError: true }
  })
  for (const s of sources) {
    console.log(`\n[${s.name}]`)
    console.log(`  lastFetchedAt: ${s.lastFetchedAt}`)
    console.log(`  lastError: ${s.lastError ?? 'none'}`)
  }
  await db.$disconnect()
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
