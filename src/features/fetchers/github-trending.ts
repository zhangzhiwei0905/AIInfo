import * as cheerio from 'cheerio'
import type { Source } from '@prisma/client'
import { DiagnosticError } from '@/features/sources/diagnostics'
import type { RawItem, Fetcher } from './types'

export function parseTrendingHtml(html: string): RawItem[] {
  const $ = cheerio.load(html)
  const items: RawItem[] = []

  $('article.Box-row').each((_, el) => {
    const $el = $(el)
    const href = $el.find('h2 a').attr('href') ?? ''
    const slug = href.replace(/^\//, '')
    const url = `https://github.com/${slug}`
    const rawContent = $el.find('p').first().text().trim() || undefined

    const starText = $el.find('a[href$="/stargazers"]').text()
    const score = parseInt(starText.replace(/[,\s]/g, '').match(/\d+/)?.[0] ?? '0', 10)

    if (slug && slug.includes('/')) {
      items.push({ title: slug, url, rawContent, score })
    }
  })

  return items
}

export const githubTrendingFetcher: Fetcher = {
  async fetch(source: Source): Promise<RawItem[]> {
    const config = source.config as { language?: string; githubLanguage?: string } | null
    const language = config?.githubLanguage ?? config?.language
    const lang = language ? `?language=${encodeURIComponent(language)}` : ''
    const res = await fetch(
      `https://github.com/trending${lang}`,
      {
        headers: { 'User-Agent': 'AI-Radar/0.1' },
        signal: AbortSignal.timeout(15_000),
      }
    )
    const html = await res.text()
    if (!res.ok) {
      throw new DiagnosticError('HTTP', `GitHub Trending returned HTTP ${res.status} ${res.statusText}`, html.slice(0, 300))
    }
    const items = parseTrendingHtml(html)
    if (items.length === 0) throw new DiagnosticError('EMPTY', 'No repositories parsed from GitHub Trending')
    return items
  },
}
