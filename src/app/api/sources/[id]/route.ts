import { NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { ok, fail } from '@/lib/api'
import { patchSourceSchema } from '@/features/sources/schema'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(fail('Invalid JSON'), { status: 400 })
  }

  const parsed = patchSourceSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(fail(parsed.error.message), { status: 400 })
  }

  try {
    const source = await db.source.update({
      where: { id },
      data: {
        ...parsed.data,
        config: parsed.data.config as Prisma.InputJsonValue | undefined,
      },
    })
    return NextResponse.json(ok(source))
  } catch {
    return NextResponse.json(fail('Source not found'), { status: 404 })
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  try {
    await db.source.delete({ where: { id } })
    return NextResponse.json(ok({ deleted: true }))
  } catch {
    return NextResponse.json(fail('Source not found'), { status: 404 })
  }
}
