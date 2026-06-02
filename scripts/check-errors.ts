import { config } from 'dotenv'
config()
import { db } from '../src/lib/db'

async function main() {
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
