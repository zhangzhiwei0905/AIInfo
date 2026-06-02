import type { Source } from '@prisma/client'

export interface RawItem {
  title: string
  url: string
  author?: string
  rawContent?: string
  publishedAt?: Date
  score?: number
}

export interface Fetcher {
  fetch(source: Source): Promise<RawItem[]>
}
