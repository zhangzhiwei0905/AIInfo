import { createHash } from 'node:crypto'

const TRACKING_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref']

export function normalizeUrl(raw: string): string {
  const u = new URL(raw)
  u.hostname = u.hostname.toLowerCase()
  u.hash = ''
  for (const p of TRACKING_PARAMS) u.searchParams.delete(p)
  let s = u.toString()
  if (s.endsWith('/')) s = s.slice(0, -1)
  return s
}

export function dedupeKey(url: string): string {
  return createHash('sha256').update(normalizeUrl(url)).digest('hex')
}
