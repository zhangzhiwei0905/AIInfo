import { NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { ok, fail } from '@/lib/api'
import { createSourceSchema } from '@/features/sources/schema'
import { createSourceDataFromTemplate } from '@/features/sources/templates'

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

  const parsed = createSourceSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(fail(parsed.error.message), { status: 400 })
  }

  try {
    if ('templateKey' in parsed.data) {
      const data = createSourceDataFromTemplate(parsed.data.templateKey)
      const source = await db.source.create({
        data: {
          ...data,
          url: parsed.data.url ?? data.url,
          enabled: parsed.data.enabled ?? data.enabled,
        },
      })
      return NextResponse.json(ok(source), { status: 201 })
    }

    const source = await db.source.create({
      data: {
        ...parsed.data,
        config: parsed.data.config as Prisma.InputJsonValue | undefined,
      },
    })
    return NextResponse.json(ok(source), { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json(fail(message), { status: 400 })
  }
}
