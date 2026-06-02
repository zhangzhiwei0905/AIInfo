'use client'

import { useState } from 'react'
import { Star, ArrowSquareOut, Clock, Tag as TagIcon } from '@phosphor-icons/react'

interface Tag { id: string; name: string }
interface Source { name: string; type: string }

interface Item {
  id: string
  title: string
  url: string
  summary: string | null
  tags: Tag[]
  source: Source
  score: number | null
  publishedAt: string | null
  fetchedAt: string
  isRead: boolean
  isStarred: boolean
  aiStatus: string
}

interface ItemCardProps {
  item: Item
  onTagClick?: (tag: string) => void
}

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}

const SOURCE_LABELS: Record<string, string> = {
  RSS: 'RSS',
  GITHUB_TRENDING: 'GitHub',
  HACKERNEWS: 'HN',
  REDDIT: 'Reddit',
}

export function ItemCard({ item, onTagClick }: ItemCardProps) {
  const [isRead, setIsRead] = useState(item.isRead)
  const [isStarred, setIsStarred] = useState(item.isStarred)

  async function handleClick() {
    if (!isRead) {
      setIsRead(true)
      await fetch(`/api/items/${item.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isRead: true }),
      })
    }
    window.open(item.url, '_blank', 'noopener,noreferrer')
  }

  async function toggleStar(e: React.MouseEvent) {
    e.stopPropagation()
    const next = !isStarred
    setIsStarred(next)
    await fetch(`/api/items/${item.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ isStarred: next }),
    })
  }

  const dimmed = isRead

  return (
    <article
      style={{
        borderBottom: '1px solid var(--border)',
        padding: '14px 0',
        opacity: dimmed ? 0.55 : 1,
        transition: 'opacity 0.2s',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        {/* Main content */}
        <div className="flex-1 min-w-0">
          {/* Meta row */}
          <div
            className="flex items-center gap-2 mb-1"
            style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}
          >
            <span
              className="font-mono uppercase tracking-wide"
              style={{
                background: 'var(--bg-subtle)',
                padding: '1px 6px',
                borderRadius: '3px',
                color: 'var(--text-secondary)',
                fontSize: '0.68rem',
              }}
            >
              {SOURCE_LABELS[item.source.type] ?? item.source.type}
            </span>
            <span style={{ color: 'var(--border)' }}>·</span>
            <span className="flex items-center gap-1">
              <Clock size={10} />
              {relativeTime(item.publishedAt ?? item.fetchedAt)}
            </span>
            {item.score != null && item.score > 0 && (
              <>
                <span style={{ color: 'var(--border)' }}>·</span>
                <span>{item.score} pts</span>
              </>
            )}
          </div>

          {/* Title */}
          <button
            onClick={handleClick}
            className="text-left w-full"
            style={{
              cursor: 'pointer',
              background: 'none',
              border: 'none',
              padding: 0,
              font: 'inherit',
              color: 'var(--text-primary)',
              fontWeight: 500,
              fontSize: '0.9375rem',
              lineHeight: 1.4,
              letterSpacing: '-0.01em',
            }}
          >
            <span className="flex items-start gap-1.5">
              {item.title}
              <ArrowSquareOut
                size={13}
                style={{ flexShrink: 0, marginTop: 3, color: 'var(--text-muted)' }}
              />
            </span>
          </button>

          {/* AI summary */}
          {item.summary && (
            <p
              style={{
                margin: '6px 0 0',
                color: 'var(--text-secondary)',
                fontSize: '0.8125rem',
                lineHeight: 1.55,
              }}
            >
              {item.summary}
            </p>
          )}
          {!item.summary && item.aiStatus === 'PENDING' && (
            <p
              style={{
                margin: '6px 0 0',
                color: 'var(--text-muted)',
                fontSize: '0.75rem',
                fontStyle: 'italic',
              }}
            >
              摘要生成中...
            </p>
          )}

          {/* Tags */}
          {item.tags.length > 0 && (
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              <TagIcon size={11} style={{ color: 'var(--text-muted)' }} />
              {item.tags.map((t) => (
                <button
                  key={t.id}
                  onClick={(e) => {
                    e.stopPropagation()
                    onTagClick?.(t.name)
                  }}
                  style={{
                    background: 'var(--tag-bg)',
                    color: 'var(--tag-fg)',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '1px 7px',
                    fontSize: '0.7rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    letterSpacing: '0.01em',
                  }}
                >
                  {t.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Star button */}
        <button
          onClick={toggleStar}
          aria-label={isStarred ? '取消收藏' : '收藏'}
          style={{
            flexShrink: 0,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: '2px',
            color: isStarred ? 'var(--accent)' : 'var(--text-muted)',
            transition: 'color 0.15s',
          }}
        >
          <Star size={16} weight={isStarred ? 'fill' : 'regular'} />
        </button>
      </div>
    </article>
  )
}
