import { config } from 'dotenv'
config()

async function main() {
  const { db } = await import('../src/lib/db')
  const failed = await db.item.findMany({
    where: { aiStatus: 'FAILED' },
    take: 3,
    select: { title: true, aiError: true },
  })
  for (const item of failed) {
    console.log(`\n[${item.title}]`)
    console.log(item.aiError)
  }
  await db.$disconnect()
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
