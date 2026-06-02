import * as cheerio from 'cheerio'
import type { Source } from '@prisma/client'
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
    const config = source.config as { language?: string } | null
    const lang = config?.language ? `?language=${encodeURIComponent(config.language)}` : ''
    const res = await fetch(
      `https://github.com/trending${lang}`,
      {
        headers: { 'User-Agent': 'AIRadar/1.0' },
        signal: AbortSignal.timeout(15_000),
      }
    )
    const html = await res.text()
    return parseTrendingHtml(html)
  },
}
