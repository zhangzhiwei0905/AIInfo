import { config } from 'dotenv'
config()

async function main() {
  const [{ runAiStage }, { processItem }] = await Promise.all([
    import('../src/features/pipeline/ai-stage'),
    import('../src/features/ai/process'),
  ])
  console.log('Running AI stage (limit: 30)...')
  await runAiStage({ process: processItem, limit: 30, concurrency: 3 })
  console.log('AI stage complete.')
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
