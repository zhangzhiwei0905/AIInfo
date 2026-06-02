import { NextResponse } from 'next/server'
import { ok } from '@/lib/api'
import { runPipeline } from '@/features/pipeline/run'

export async function POST(_request: Request) {
  // Fire-and-forget — don't await so the response is immediate
  runPipeline().catch(console.error)
  return NextResponse.json(ok({ triggered: true }))
}
