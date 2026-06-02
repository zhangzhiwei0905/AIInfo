import { NextResponse } from 'next/server'
import type { Prisma, Source } from '@prisma/client'
import { getFetcher } from '@/features/fetchers'
import { testSource } from '@/features/sources/test-source'
import { testSourceSchema } from '@/features/sources/schema'
import { ok, fail } from '@/lib/api'

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(fail('Invalid JSON'), { status: 400 })
  }

  const parsed = testSourceSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(fail(parsed.error.message), { status: 400 })
  }

  const now = new Date()
  const source = {
    id: 'unsaved',
    type: parsed.data.type,
    name: parsed.data.name,
    url: parsed.data.url ?? null,
    config: (parsed.data.config ?? null) as Prisma.JsonValue,
    enabled: parsed.data.enabled ?? true,
    lastFetchedAt: null,
    lastError: null,
    createdAt: now,
  } satisfies Source

  const result = await testSource(source, { getFetcher })
  return NextResponse.json(ok(result))
}
