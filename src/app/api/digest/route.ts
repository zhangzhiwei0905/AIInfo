import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { ok, fail } from '@/lib/api'

const querySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
})

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const parsed = querySchema.safeParse(Object.fromEntries(searchParams))

  if (!parsed.success) {
    return NextResponse.json(fail(parsed.error.message), { status: 400 })
  }

  const { date } = parsed.data

  if (date) {
    const start = new Date(date)
    if (isNaN(start.getTime())) {
      return NextResponse.json(fail('Invalid date'), { status: 400 })
    }
    const end = new Date(start)
    end.setDate(end.getDate() + 1)
    const digest = await db.digest.findFirst({
      where: { date: { gte: start, lt: end } },
    })
    return NextResponse.json(ok(digest ?? null))
  }

  const digest = await db.digest.findFirst({
    orderBy: { date: 'desc' },
  })
  return NextResponse.json(ok(digest ?? null))
}
