import OpenAI from 'openai'
import { env } from './env'

let client: OpenAI | null = null

export function deepseek(): OpenAI {
  if (!client) {
    const e = env()
    client = new OpenAI({
      apiKey: e.DEEPSEEK_API_KEY,
      baseURL: e.DEEPSEEK_BASE_URL,
    })
  }
  return client
}
