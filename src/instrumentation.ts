export async function register() {
  // Only run in Node.js runtime, not in Edge runtime
  if (process.env.NEXT_RUNTIME !== 'nodejs') return

  const { default: cron } = await import('node-cron')
  const { runPipeline } = await import('@/features/pipeline/run')
  const { runDigestJob } = await import('@/features/pipeline/digest-job')
  const { generateDigest } = await import('@/features/ai/digest')

  // Guard against double-registration in dev hot-reload
  const g = globalThis as typeof globalThis & { _cronRegistered?: boolean }
  if (g._cronRegistered) return
  g._cronRegistered = true

  // Fetch pipeline every 30 minutes
  cron.schedule('*/30 * * * *', () => {
    console.log('[cron] triggering pipeline')
    runPipeline().catch(console.error)
  })

  // Daily digest at 08:00
  cron.schedule('0 8 * * *', () => {
    console.log('[cron] triggering daily digest')
    runDigestJob({ generate: generateDigest }).catch(console.error)
  })

  console.log('[instrumentation] cron jobs registered')
}
