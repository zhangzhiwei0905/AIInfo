'use client'

import { useState, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import { CaretLeft, CaretRight, CalendarBlank } from '@phosphor-icons/react'

interface Digest {
  id: string
  date: string
  content: string
  itemCount: number
  createdAt: string
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr)
  return d.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10)
}

function offsetDate(dateStr: string, delta: number): string {
  const d = new Date(dateStr)
  d.setDate(d.getDate() + delta)
  return d.toISOString().slice(0, 10)
}

export default function DigestPage() {
  const [date, setDate] = useState(todayStr())
  const [digest, setDigest] = useState<Digest | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/digest?date=${date}`)
      .then((r) => r.json())
      .then((body) => {
        setDigest(body.data)
      })
      .finally(() => setLoading(false))
  }, [date])

  const isToday = date === todayStr()

  return (
    <div className="max-w-[720px]">
      {/* Date navigation */}
      <div className="flex items-center gap-3 mb-6">
        <CalendarBlank size={16} style={{ color: 'var(--text-muted)' }} />
        <button
          onClick={() => setDate(offsetDate(date, -1))}
          style={{
            background: 'none', border: '1px solid var(--border)',
            borderRadius: '6px', width: 28, height: 28,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: 'var(--text-secondary)',
          }}
        >
          <CaretLeft size={13} />
        </button>
        <span
          style={{
            fontSize: '0.875rem', fontWeight: 500,
            color: 'var(--text-primary)', minWidth: 120, textAlign: 'center',
          }}
        >
          {formatDate(date)}
        </span>
        <button
          onClick={() => setDate(offsetDate(date, 1))}
          disabled={isToday}
          style={{
            background: 'none', border: '1px solid var(--border)',
            borderRadius: '6px', width: 28, height: 28,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: isToday ? 'default' : 'pointer',
            color: isToday ? 'var(--border)' : 'var(--text-secondary)',
          }}
        >
          <CaretRight size={13} />
        </button>
      </div>

      {/* Digest content */}
      {loading && (
        <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>加载中...</div>
      )}

      {!loading && !digest && (
        <div
          style={{
            padding: '48px 0',
            textAlign: 'center',
            color: 'var(--text-muted)',
            fontSize: '0.875rem',
          }}
        >
          <p>该日期暂无日报</p>
          <p style={{ marginTop: 8, fontSize: '0.8125rem' }}>
            日报每天 08:00 自动生成，或前往来源页面手动触发抓取
          </p>
        </div>
      )}

      {!loading && digest && (
        <div>
          <div
            className="flex items-center gap-2 mb-4"
            style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'var(--font-geist-mono)' }}
          >
            <span>共 {digest.itemCount} 条资讯</span>
            <span style={{ color: 'var(--border)' }}>·</span>
            <span>
              生成于{' '}
              {new Date(digest.createdAt).toLocaleTimeString('zh-CN', {
                hour: '2-digit', minute: '2-digit',
              })}
            </span>
          </div>
          <div
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              borderRadius: '10px',
              padding: '24px 28px',
            }}
          >
            <div className="prose">
              <ReactMarkdown>{digest.content}</ReactMarkdown>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
