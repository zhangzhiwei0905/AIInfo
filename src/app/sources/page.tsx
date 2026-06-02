'use client'

import { useState, useEffect } from 'react'
import {
  Plus,
  ArrowsClockwise,
  Trash,
  ToggleRight,
  ToggleLeft,
  Warning,
  PencilSimple,
  FloppyDisk,
  X,
  TestTube,
  CheckCircle,
} from '@phosphor-icons/react'
import {
  failedTestFeedback,
  formatTestFeedback,
  pendingTestFeedback,
  type SourceTestFeedback,
} from './test-feedback'
import type { Source, SourceConfig, SourceTemplate } from './types'

const TYPE_LABELS: Record<string, string> = {
  RSS: 'RSS',
  GITHUB_TRENDING: 'GitHub Trending',
  HACKERNEWS: 'Hacker News',
  REDDIT: 'Reddit',
}

const TIER_LABELS = { CORE: '核心', EXPLORE: '探索' }

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 2) return '刚刚'
  if (mins < 60) return `${mins} 分钟前`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} 小时前`
  return `${Math.floor(hrs / 24)} 天前`
}

function sourceTier(source: Source): 'CORE' | 'EXPLORE' {
  return source.config?.tier === 'CORE' ? 'CORE' : 'EXPLORE'
}

function parseDiagnostic(lastError: string | null) {
  if (!lastError) return null
  const firstLine = lastError.split('\n')[0]
  const match = firstLine.match(/^\[(NETWORK|HTTP|PARSE|EMPTY|CONFIG)\]\s*(.*)$/)
  if (!match) return { code: 'NETWORK', message: firstLine }
  return { code: match[1], message: match[2] }
}

function suggestionFor(code: string): string {
  switch (code) {
    case 'HTTP': return '检查状态码；403/404 通常需要替换 Feed 或禁用。'
    case 'PARSE': return '返回内容不是标准 RSS/Atom，建议换 Feed 地址。'
    case 'EMPTY': return '抓取成功但无条目，确认地址是 Feed 且筛选不过窄。'
    case 'CONFIG': return '补全 URL 或来源配置后重新测试。'
    default: return '检查本地网络、代理或目标站访问限制。'
  }
}

const buttonBase = {
  height: 32,
  padding: '0 12px',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  borderRadius: '6px',
  cursor: 'pointer',
  fontSize: '0.8125rem',
} as const

const inputStyle = {
  width: '100%',
  height: 32,
  fontSize: '0.8125rem',
  background: 'var(--bg)',
  border: '1px solid var(--border)',
  borderRadius: '6px',
  color: 'var(--text-primary)',
  padding: '0 10px',
  outline: 'none',
} as const

function SourceBadge({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ fontSize: '0.68rem', background: 'var(--bg-subtle)', color: 'var(--text-muted)', borderRadius: '3px', padding: '1px 6px', fontFamily: 'var(--font-geist-mono)' }}>
      {children}
    </span>
  )
}

export default function SourcesPage() {
  const [sources, setSources] = useState<Source[]>([])
  const [templates, setTemplates] = useState<SourceTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [form, setForm] = useState({ type: 'RSS', name: '', url: '', subreddit: '', githubLanguage: '', tier: 'EXPLORE' })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({ name: '', url: '', subreddit: '', githubLanguage: '', tier: 'EXPLORE' })
  const [templateUrls, setTemplateUrls] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [fetchStatus, setFetchStatus] = useState<'idle' | 'triggered'>('idle')
  const [testing, setTesting] = useState<Record<string, boolean>>({})
  const [testFeedback, setTestFeedback] = useState<Record<string, SourceTestFeedback>>({})

  async function loadSources() {
    setLoading(true)
    const [sourceRes, templateRes] = await Promise.all([
      fetch('/api/sources'),
      fetch('/api/source-templates').catch(() => null),
    ])
    const body = await sourceRes.json()
    if (body.success) setSources(body.data)
    if (templateRes) {
      const templateBody = await templateRes.json()
      if (templateBody.success) setTemplates(templateBody.data)
    }
    setLoading(false)
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadSources()
  }, [])

  async function toggleEnabled(id: string, enabled: boolean) {
    const res = await fetch(`/api/sources/${id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ enabled: !enabled }),
    })
    const body = await res.json()
    if (body.success) setSources((prev) => prev.map((s) => (s.id === id ? body.data : s)))
  }

  async function deleteSource(id: string) {
    if (!confirm('确认删除该来源？相关资讯也会一并删除。')) return
    await fetch(`/api/sources/${id}`, { method: 'DELETE' })
    setSources((prev) => prev.filter((s) => s.id !== id))
  }

  function beginEdit(source: Source) {
    setEditingId(source.id)
    setEditForm({
      name: source.name,
      url: source.url ?? '',
      subreddit: typeof source.config?.subreddit === 'string' ? source.config.subreddit : '',
      githubLanguage: typeof source.config?.githubLanguage === 'string' ? source.config.githubLanguage : '',
      tier: sourceTier(source),
    })
  }

  async function saveEdit(source: Source) {
    const config = {
      ...(source.config ?? {}),
      tier: editForm.tier,
      subreddit: editForm.subreddit || undefined,
      githubLanguage: editForm.githubLanguage || undefined,
    }
    const res = await fetch(`/api/sources/${source.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: editForm.name, url: editForm.url || null, config }),
    })
    const body = await res.json()
    if (body.success) {
      setSources((prev) => prev.map((s) => (s.id === source.id ? body.data : s)))
      setEditingId(null)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    const config: SourceConfig = { tier: form.tier as 'CORE' | 'EXPLORE' }
    if (form.subreddit) config.subreddit = form.subreddit
    if (form.githubLanguage) config.githubLanguage = form.githubLanguage
    const res = await fetch('/api/sources', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: form.type, name: form.name, url: form.url || undefined, config }),
    })
    const body = await res.json()
    if (body.success) {
      setSources((prev) => [body.data, ...prev])
      setForm({ type: 'RSS', name: '', url: '', subreddit: '', githubLanguage: '', tier: 'EXPLORE' })
      setShowForm(false)
    }
    setSubmitting(false)
  }

  async function addTemplate(template: SourceTemplate) {
    const url = templateUrls[template.key] || template.url
    const res = await fetch('/api/sources', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ templateKey: template.key, url: url || undefined }),
    })
    const body = await res.json()
    if (body.success) setSources((prev) => [body.data, ...prev])
  }

  async function testSavedSource(source: Source) {
    setTesting((prev) => ({ ...prev, [source.id]: true }))
    setTestFeedback((prev) => ({ ...prev, [source.id]: pendingTestFeedback() }))

    try {
      const res = await fetch(`/api/sources/${source.id}/test`, { method: 'POST' })
      const body = await res.json()

      if (body.success) {
        setTestFeedback((prev) => ({ ...prev, [source.id]: formatTestFeedback(body.data) }))
      } else {
        setTestFeedback((prev) => ({
          ...prev,
          [source.id]: failedTestFeedback(`测试失败：${body.error ?? '接口没有返回可用结果'}`),
        }))
      }
    } catch (err) {
      setTestFeedback((prev) => ({
        ...prev,
        [source.id]: failedTestFeedback('测试失败：请求没有成功发出', err instanceof Error ? err.message : undefined),
      }))
    } finally {
      setTesting((prev) => ({ ...prev, [source.id]: false }))
    }
  }

  async function triggerFetch() {
    setFetchStatus('triggered')
    await fetch('/api/cron', { method: 'POST' })
    setTimeout(() => setFetchStatus('idle'), 3000)
  }

  const failed = sources.filter((s) => !!s.lastError)
  const active = sources.filter((s) => s.enabled && !s.lastError)
  const disabled = sources.filter((s) => !s.enabled)
  const core = active.filter((s) => sourceTier(s) === 'CORE')
  const explore = active.filter((s) => sourceTier(s) === 'EXPLORE')
  const stats = [
    ['总来源', sources.length],
    ['成功', sources.filter((s) => s.lastFetchedAt && !s.lastError).length],
    ['失败', failed.length],
    ['从未抓取', sources.filter((s) => !s.lastFetchedAt).length],
    ['禁用', disabled.length],
  ]

  function renderSource(source: Source, emphasize = false) {
    const diagnostic = parseDiagnostic(source.lastError)
    const feedback = testFeedback[source.id]
    const isEditing = editingId === source.id
    return (
      <div key={source.id} style={{ borderBottom: '1px solid var(--border)', padding: '12px 0', opacity: source.enabled ? 1 : 0.55 }}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span style={{ fontWeight: 500, fontSize: '0.875rem', color: 'var(--text-primary)' }}>{source.name}</span>
              <SourceBadge>{TYPE_LABELS[source.type] ?? source.type}</SourceBadge>
              <SourceBadge>{TIER_LABELS[sourceTier(source)]}</SourceBadge>
              {diagnostic && <span style={{ fontSize: '0.68rem', color: 'var(--destructive)', border: '1px solid var(--destructive)', borderRadius: 3, padding: '0 5px' }}>{diagnostic.code}</span>}
            </div>

            {isEditing ? (
              <div className="grid gap-2 mt-2" style={{ gridTemplateColumns: 'minmax(140px, 1fr) minmax(220px, 2fr) 110px' }}>
                <input value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} style={inputStyle} />
                <input value={editForm.url} onChange={(e) => setEditForm((f) => ({ ...f, url: e.target.value }))} style={inputStyle} placeholder="https://..." />
                <select value={editForm.tier} onChange={(e) => setEditForm((f) => ({ ...f, tier: e.target.value }))} style={inputStyle}>
                  <option value="CORE">核心</option>
                  <option value="EXPLORE">探索</option>
                </select>
                {source.type === 'REDDIT' && <input value={editForm.subreddit} onChange={(e) => setEditForm((f) => ({ ...f, subreddit: e.target.value }))} style={inputStyle} placeholder="subreddit" />}
                {source.type === 'GITHUB_TRENDING' && <input value={editForm.githubLanguage} onChange={(e) => setEditForm((f) => ({ ...f, githubLanguage: e.target.value }))} style={inputStyle} placeholder="language" />}
              </div>
            ) : (
              <>
                {source.url && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 560 }}>{source.url}</div>}
                <div className="flex items-center gap-3 mt-1 flex-wrap" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  <span>{source.lastFetchedAt ? `上次抓取 ${relativeTime(source.lastFetchedAt)}` : '从未抓取'}</span>
                  {diagnostic && <span style={{ color: 'var(--destructive)', display: 'flex', alignItems: 'center', gap: 3 }}><Warning size={11} />{diagnostic.message.slice(0, 90)}</span>}
                </div>
                {emphasize && diagnostic && <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 4 }}>{suggestionFor(diagnostic.code)}</div>}
                {feedback && <div role="status" aria-live="polite" style={{ fontSize: '0.75rem', color: feedback.status === 'success' ? 'var(--accent)' : feedback.status === 'pending' ? 'var(--text-secondary)' : 'var(--destructive)', marginTop: 8, padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 6, background: 'var(--bg-subtle)' }}><div style={{ fontWeight: 500 }}>{feedback.message}</div>{feedback.detail && <div style={{ color: 'var(--text-muted)', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 680 }}>{feedback.detail}</div>}</div>}
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {isEditing ? (
              <>
                <button onClick={() => saveEdit(source)} title="保存" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--accent)' }}><FloppyDisk size={16} /></button>
                <button onClick={() => setEditingId(null)} title="取消" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--text-muted)' }}><X size={16} /></button>
              </>
            ) : (
              <>
                <button onClick={() => testSavedSource(source)} disabled={testing[source.id]} title="测试抓取" style={{ ...buttonBase, height: 28, padding: '0 8px', background: testing[source.id] ? 'var(--bg-subtle)' : 'none', border: '1px solid var(--border)', cursor: testing[source.id] ? 'wait' : 'pointer', color: testing[source.id] ? 'var(--accent)' : 'var(--text-muted)' }}><TestTube size={15} />{testing[source.id] ? '测试中' : '测试'}</button>
                <button onClick={() => beginEdit(source)} title="编辑" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--text-muted)' }}><PencilSimple size={15} /></button>
                <button onClick={() => toggleEnabled(source.id, source.enabled)} title={source.enabled ? '禁用' : '启用'} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: source.enabled ? 'var(--accent)' : 'var(--text-muted)' }}>{source.enabled ? <ToggleRight size={20} weight="fill" /> : <ToggleLeft size={20} />}</button>
                <button onClick={() => deleteSource(source.id)} title="删除" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--text-muted)' }}><Trash size={15} /></button>
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-[1100px]">
      <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
        <h1 style={{ fontSize: '1.0625rem', fontWeight: 600 }}>来源中心</h1>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={triggerFetch} style={{ ...buttonBase, background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: fetchStatus === 'triggered' ? 'var(--accent)' : 'var(--text-secondary)' }}><ArrowsClockwise size={13} />{fetchStatus === 'triggered' ? '已触发' : '立即抓取'}</button>
          <button onClick={() => setShowTemplates((v) => !v)} style={{ ...buttonBase, background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}><CheckCircle size={13} />推荐来源</button>
          <button onClick={() => setShowForm((v) => !v)} style={{ ...buttonBase, background: 'var(--accent)', border: 'none', color: 'var(--accent-fg)', fontWeight: 500 }}><Plus size={13} />自定义来源</button>
        </div>
      </div>

      <div className="grid gap-2 mb-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))' }}>
        {stats.map(([label, value]) => <div key={label} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '10px 12px', background: 'var(--bg-elevated)' }}><div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{label}</div><div style={{ fontSize: '1.1rem', fontWeight: 600 }}>{value}</div></div>)}
      </div>

      {showTemplates && <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 16, marginBottom: 16, background: 'var(--bg-elevated)' }}>
        <div className="flex items-center justify-between mb-3"><strong style={{ fontSize: '0.875rem' }}>推荐来源</strong><span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>第三方来源需要填可用 Feed URL</span></div>
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
          {templates.map((template) => <div key={template.key} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12 }}>
            <div className="flex items-center gap-2 mb-1 flex-wrap"><span style={{ fontWeight: 500, fontSize: '0.875rem' }}>{template.name}</span><SourceBadge>{TIER_LABELS[template.tier]}</SourceBadge><SourceBadge>{template.language}</SourceBadge></div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', minHeight: 36 }}>{template.description}</div>
            {template.requiresUrl && <input value={templateUrls[template.key] ?? ''} onChange={(e) => setTemplateUrls((prev) => ({ ...prev, [template.key]: e.target.value }))} placeholder={template.urlTemplate ?? 'https://...'} style={{ ...inputStyle, marginTop: 8 }} />}
            <button onClick={() => addTemplate(template)} disabled={template.requiresUrl && !templateUrls[template.key]} style={{ ...buttonBase, marginTop: 8, height: 30, background: 'var(--accent)', color: 'var(--accent-fg)', border: 'none', opacity: template.requiresUrl && !templateUrls[template.key] ? 0.5 : 1 }}>添加</button>
          </div>)}
        </div>
      </div>}

      {showForm && <form onSubmit={handleSubmit} style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 8, padding: 16, marginBottom: 16 }}>
        <div className="grid gap-3" style={{ gridTemplateColumns: '120px minmax(160px, 1fr) minmax(220px, 2fr) 110px' }}>
          <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} style={inputStyle}>{Object.entries(TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="名称" style={inputStyle} />
          <input required={form.type === 'RSS'} value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} placeholder="https://..." style={inputStyle} />
          <select value={form.tier} onChange={(e) => setForm((f) => ({ ...f, tier: e.target.value }))} style={inputStyle}><option value="CORE">核心</option><option value="EXPLORE">探索</option></select>
          {form.type === 'REDDIT' && <input value={form.subreddit} onChange={(e) => setForm((f) => ({ ...f, subreddit: e.target.value }))} placeholder="subreddit" style={inputStyle} />}
          {form.type === 'GITHUB_TRENDING' && <input value={form.githubLanguage} onChange={(e) => setForm((f) => ({ ...f, githubLanguage: e.target.value }))} placeholder="language" style={inputStyle} />}
        </div>
        <div className="flex items-center gap-2 mt-3"><button type="submit" disabled={submitting} style={{ ...buttonBase, height: 30, background: 'var(--accent)', color: 'var(--accent-fg)', border: 'none' }}>{submitting ? '保存中...' : '保存'}</button><button type="button" onClick={() => setShowForm(false)} style={{ ...buttonBase, height: 30, background: 'none', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}>取消</button></div>
      </form>}

      {loading && <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', padding: '24px 0' }}>加载中...</div>}
      {!loading && sources.length === 0 && <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', padding: '48px 0', textAlign: 'center' }}>暂无来源，请添加</div>}

      {!loading && failed.length > 0 && <section className="mb-6"><h2 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: 6 }}>失败诊断</h2>{failed.map((source) => renderSource(source, true))}</section>}
      {!loading && core.length > 0 && <section className="mb-6"><h2 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: 6 }}>核心来源</h2>{core.map((source) => renderSource(source))}</section>}
      {!loading && explore.length > 0 && <section className="mb-6"><h2 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: 6 }}>探索来源</h2>{explore.map((source) => renderSource(source))}</section>}
      {!loading && disabled.length > 0 && <section><h2 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: 6 }}>禁用来源</h2>{disabled.map((source) => renderSource(source))}</section>}
    </div>
  )
}
