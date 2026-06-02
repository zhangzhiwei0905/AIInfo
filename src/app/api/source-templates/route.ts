import { NextResponse } from 'next/server'
import { SOURCE_TEMPLATES } from '@/features/sources/templates'
import { ok } from '@/lib/api'

export async function GET() {
  return NextResponse.json(ok(SOURCE_TEMPLATES))
}
