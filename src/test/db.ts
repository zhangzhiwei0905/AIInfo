import { db } from '@/lib/db'

export async function resetDb() {
  await db.item.deleteMany()
  await db.tag.deleteMany()
  await db.source.deleteMany()
  await db.digest.deleteMany()
}
