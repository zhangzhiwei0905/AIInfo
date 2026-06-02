'use client'

import { useState, useEffect } from 'react'
import { Plus, ArrowsClockwise, Trash, ToggleRight, ToggleLeft, Warning } from '@phosphor-icons/react'

interface Source {
  id: string
  type: string
  name: string
  url: string | null
  enabled: boolean
  lastFetchedAt: string | null
  lastError: string | null
  createdAt: string
}

const TYPE_LABELS: Record<string, string> = {
  RSS: 'RSS',
  GITHUB_TRENDING: 'GitHub Trending',
  HACKERNEWS: 'Hacker News',
  REDDIT: 'Reddit',
}

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 2) return '刚刚'
  if (mins < 60) return `${mins} 分钟前`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} 小时前`
  return `${Math.floor(hrs / 24)} 天前`
}

export default function SourcesPage() {
  const [sources, setSources] = useState<Source[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ type: 'RSS', name: '', url: '' })
  const [submitting, setSubmitting] = useState(false)
  const [fetchStatus, setFetchStatus] = useState<'idle' | 'triggered'>('idle')

  async function loadSources() {
    setLoading(true)
    const res = await fetch('/api/sources')
    const body = await res.json()
    if (body.success) setSources(body.data)
    setLoading(false)
  }

  useEffect(() => { loadSources() }, [])

  async function toggleEnabled(id: string, enabled: boolean) {
    await fetch(`/api/sources/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ enabled: !enabled }),
    })
    setSources((prev) =>
      prev.map((s) => (s.id === id ? { ...s, enabled: !enabled } : s)),
    )
  }

  async function deleteSource(id: string) {
    if (!confirm('确认删除该来源？相关资讯也会一并删除。')) return
    await fetch(`/api/sources/${id}`, { method: 'DELETE' })
    setSources((prev) => prev.filter((s) => s.id !== id))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    const res = await fetch('/api/sources', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        type: form.type,
        name: form.name,
        url: form.url || undefined,
      }),
    })
    const body = await res.json()
    if (body.success) {
      setSources((prev) => [body.data, ...prev])
      setForm({ type: 'RSS', name: '', url: '' })
      setShowForm(false)
    }
    setSubmitting(false)
  }

  async function triggerFetch() {
    setFetchStatus('triggered')
    await fetch('/api/cron', { method: 'POST' })
    setTimeout(() => setFetchStatus('idle'), 3000)
  }

  return (
    <div className="max-w-[800px]">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <h1 style={{ fontSize: '1.0625rem', fontWeight: 600, letterSpacing: '-0.01em' }}>
          资讯来源
        </h1>
        <div className="flex items-center gap-2">
          <button
            onClick={triggerFetch}
            style={{
              height: 32, padding: '0 12px',
              display: 'flex', alignItems: 'center', gap: 6,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '0.8125rem',
              color: fetchStatus === 'triggered' ? 'var(--accent)' : 'var(--text-secondary)',
              transition: 'color 0.2s',
            }}
          >
            <ArrowsClockwise size={13} />
            {fetchStatus === 'triggered' ? '已触发' : '立即抓取'}
          </button>
          <button
            onClick={() => setShowForm((v) => !v)}
            style={{
              height: 32, padding: '0 12px',
              display: 'flex', alignItems: 'center', gap: 6,
              background: 'var(--accent)',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '0.8125rem',
              color: 'var(--accent-fg)',
              fontWeight: 500,
            }}
          >
            <Plus size={13} />
            添加来源
          </button>
        </div>
      </div>

      {/* Add source form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            padding: '16px',
            marginBottom: 16,
          }}
        >
          <div className="flex items-start gap-3 flex-wrap">
            <div style={{ flex: '0 0 140px' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                类型
              </label>
              <select
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                style={{
                  width: '100%', height: 32,
                  fontSize: '0.8125rem',
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  color: 'var(--text-primary)',
                  padding: '0 8px',
                }}
              >
                {Object.entries(TYPE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
            <div style={{ flex: '1 1 180px' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                名称 *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="例：OpenAI Blog"
                style={{
                  width: '100%', height: 32,
                  fontSize: '0.8125rem',
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  color: 'var(--text-primary)',
                  padding: '0 10px',
                  outline: 'none',
                }}
              />
            </div>
            <div style={{ flex: '2 1 240px' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                URL {form.type === 'RSS' ? '*' : '（可选）'}
              </label>
              <input
                required={form.type === 'RSS'}
                value={form.url}
                onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
                placeholder="https://..."
                style={{
                  width: '100%', height: 32,
                  fontSize: '0.8125rem',
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  color: 'var(--text-primary)',
                  padding: '0 10px',
                  outline: 'none',
                }}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 mt-3">
            <button
              type="submit"
              disabled={submitting}
              style={{
                height: 30, padding: '0 14px',
                background: 'var(--accent)',
                color: 'var(--accent-fg)',
                border: 'none', borderRadius: '6px',
                fontSize: '0.8125rem', fontWeight: 500,
                cursor: submitting ? 'wait' : 'pointer',
              }}
            >
              {submitting ? '保存中...' : '保存'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              style={{
                height: 30, padding: '0 14px',
                background: 'none',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border)', borderRadius: '6px',
                fontSize: '0.8125rem',
                cursor: 'pointer',
              }}
            >
              取消
            </button>
          </div>
        </form>
      )}

      {/* Sources list */}
      {loading && (
        <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', padding: '24px 0' }}>
          加载中...
        </div>
      )}

      {!loading && sources.length === 0 && (
        <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', padding: '48px 0', textAlign: 'center' }}>
          暂无来源，请添加
        </div>
      )}

      <div>
        {sources.map((source) => (
          <div
            key={source.id}
            style={{
              borderBottom: '1px solid var(--border)',
              padding: '12px 0',
              opacity: source.enabled ? 1 : 0.5,
              transition: 'opacity 0.2s',
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span style={{ fontWeight: 500, fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                    {source.name}
                  </span>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      background: 'var(--bg-subtle)',
                      color: 'var(--text-muted)',
                      borderRadius: '3px',
                      padding: '1px 6px',
                      fontFamily: 'var(--font-geist-mono)',
                    }}
                  >
                    {TYPE_LABELS[source.type] ?? source.type}
                  </span>
                </div>
                {source.url && (
                  <div
                    style={{
                      fontSize: '0.75rem',
                      color: 'var(--text-muted)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      maxWidth: 360,
                    }}
                  >
                    {source.url}
                  </div>
                )}
                <div
                  className="flex items-center gap-3 mt-1"
                  style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}
                >
                  {source.lastFetchedAt && (
                    <span>上次抓取 {relativeTime(source.lastFetchedAt)}</span>
                  )}
                  {!source.lastFetchedAt && (
                    <span>从未抓取</span>
                  )}
                  {source.lastError && (
                    <span
                      style={{
                        color: 'var(--destructive)',
                        display: 'flex', alignItems: 'center', gap: 3,
                      }}
                    >
                      <Warning size={11} />
                      {source.lastError.slice(0, 60)}
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  onClick={() => toggleEnabled(source.id, source.enabled)}
                  title={source.enabled ? '禁用' : '启用'}
                  style={{
                    background: 'none', border: 'none',
                    cursor: 'pointer', padding: 4,
                    color: source.enabled ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  {source.enabled
                    ? <ToggleRight size={20} weight="fill" />
                    : <ToggleLeft size={20} />}
                </button>
                <button
                  onClick={() => deleteSource(source.id)}
                  title="删除"
                  style={{
                    background: 'none', border: 'none',
                    cursor: 'pointer', padding: 4,
                    color: 'var(--text-muted)',
                  }}
                >
                  <Trash size={15} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
