import { config } from 'dotenv'
config()

async function main() {
  const { db } = await import('../src/lib/db')
  const result = await db.item.updateMany({
    where: { aiStatus: 'FAILED' },
    data: { aiStatus: 'PENDING', aiError: null },
  })
  console.log(`Reset ${result.count} FAILED items back to PENDING`)
  await db.$disconnect()
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
