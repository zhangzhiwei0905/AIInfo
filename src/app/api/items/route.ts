import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { ok, fail } from '@/lib/api'

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).default(20).transform((v) => Math.min(v, 50)),
  filter: z.enum(['all', 'unread', 'starred']).default('all'),
  tag: z.string().optional(),
  q: z.string().optional(),
})

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const parsed = querySchema.safeParse(Object.fromEntries(searchParams))

  if (!parsed.success) {
    return NextResponse.json(fail(parsed.error.message), { status: 400 })
  }

  const { page, limit, filter, tag, q } = parsed.data

  const where: Record<string, unknown> = {}
  if (filter === 'unread') where.isRead = false
  if (filter === 'starred') where.isStarred = true
  if (tag) where.tags = { some: { name: tag } }
  if (q) where.title = { contains: q, mode: 'insensitive' }

  const [items, total] = await Promise.all([
    db.item.findMany({
      where,
      include: { tags: true, source: { select: { name: true, type: true } } },
      orderBy: { fetchedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.item.count({ where }),
  ])

  return NextResponse.json(ok(items, { total, page, limit }))
}
