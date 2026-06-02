import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { ok, fail } from '@/lib/api'

const createSchema = z.object({
  type: z.enum(['RSS', 'GITHUB_TRENDING', 'HACKERNEWS', 'REDDIT']),
  name: z.string().min(1),
  url: z.string().url().optional().nullable(),
  config: z.record(z.unknown()).optional(),
})

export async function GET(_request: Request) {
  const sources = await db.source.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      type: true,
      name: true,
      url: true,
      config: true,
      enabled: true,
      lastFetchedAt: true,
      lastError: true,
      createdAt: true,
    },
  })
  return NextResponse.json(ok(sources))
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(fail('Invalid JSON'), { status: 400 })
  }

  const parsed = createSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(fail(parsed.error.message), { status: 400 })
  }

  const source = await db.source.create({ data: parsed.data })
  return NextResponse.json(ok(source), { status: 201 })
}
