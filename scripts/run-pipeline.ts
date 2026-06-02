import { config } from 'dotenv'
config()

async function main() {
  const { runPipeline } = await import('../src/features/pipeline/run')
  await runPipeline()
  console.log('Pipeline complete.')
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
