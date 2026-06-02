import { NextResponse } from 'next/server'
import { getFetcher } from '@/features/fetchers'
import { testSource } from '@/features/sources/test-source'
import { db } from '@/lib/db'
import { ok, fail } from '@/lib/api'

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const source = await db.source.findUnique({ where: { id } })
  if (!source) return NextResponse.json(fail('Source not found'), { status: 404 })

  const result = await testSource(source, { getFetcher })
  return NextResponse.json(ok(result))
}
