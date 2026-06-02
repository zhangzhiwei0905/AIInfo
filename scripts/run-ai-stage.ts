import { config } from 'dotenv'
config()
import { runAiStage } from '../src/features/pipeline/ai-stage'
import { processItem } from '../src/features/ai/process'

console.log('Running AI stage (limit: 30)...')
runAiStage({ process: processItem, limit: 30, concurrency: 3 })
  .then(() => { console.log('AI stage complete.'); process.exit(0) })
  .catch((e) => { console.error(e); process.exit(1) })
