import { config } from 'dotenv'
config()
import { runPipeline } from '../src/features/pipeline/run'
runPipeline()
  .then(() => { console.log('Pipeline complete.'); process.exit(0) })
  .catch((e) => { console.error(e); process.exit(1) })
