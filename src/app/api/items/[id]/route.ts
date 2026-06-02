import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { ok, fail } from '@/lib/api'

const bodySchema = z.object({
  isRead: z.boolean().optional(),
  isStarred: z.boolean().optional(),
}).refine((d) => d.isRead !== undefined || d.isStarred !== undefined, {
  message: 'At least one of isRead or isStarred must be provided',
})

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

  const parsed = bodySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(fail(parsed.error.message), { status: 400 })
  }

  try {
    const item = await db.item.update({
      where: { id },
      data: parsed.data,
    })
    return NextResponse.json(ok(item))
  } catch {
    return NextResponse.json(fail('Item not found'), { status: 404 })
  }
}
