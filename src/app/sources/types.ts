export interface SourceConfig {
  tier?: 'CORE' | 'EXPLORE'
  channel?: 'OFFICIAL' | 'THIRD_PARTY' | 'API' | 'COMMUNITY'
  language?: 'zh' | 'en' | 'mixed'
  category?: 'company' | 'media' | 'research' | 'open_source' | 'community'
  templateKey?: string
  subreddit?: string
  githubLanguage?: string
  notes?: string
  [key: string]: unknown
}

export interface Source {
  id: string
  type: string
  name: string
  url: string | null
  config: SourceConfig | null
  enabled: boolean
  lastFetchedAt: string | null
  lastError: string | null
  createdAt: string
}

export interface SourceTemplate {
  key: string
  name: string
  tier: 'CORE' | 'EXPLORE'
  type: string
  channel: string
  language: string
  category: string
  url?: string
  urlTemplate?: string
  requiresUrl?: boolean
  enabledByDefault: boolean
  description: string
}

export interface TestResult {
  ok: boolean
  itemCount: number
  samples: Array<{ title: string; url: string }>
  diagnostic?: { code: string; message: string; rawError?: string }
}
