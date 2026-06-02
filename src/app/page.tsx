'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { MagnifyingGlass, ArrowsClockwise } from '@phosphor-icons/react'
import { ItemCard } from '@/components/item-card'

const TAGS = ['LLM', '多模态', 'Agent', '推理', '开源', '芯片', '产品', '安全', '研究', '机器人']
const FILTERS = [
  { value: 'all', label: '全部' },
  { value: 'unread', label: '未读' },
  { value: 'starred', label: '收藏' },
]

interface Item {
  id: string
  title: string
  url: string
  summary: string | null
  tags: { id: string; name: string }[]
  source: { name: string; type: string }
  score: number | null
  publishedAt: string | null
  fetchedAt: string
  isRead: boolean
  isStarred: boolean
  aiStatus: string
}

interface Meta { total: number; page: number; limit: number }

export default function FeedPage() {
  const [filter, setFilter] = useState('all')
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [items, setItems] = useState<Item[]>([])
  const [meta, setMeta] = useState<Meta>({ total: 0, page: 1, limit: 20 })
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Debounce search input
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => setDebouncedSearch(search), 300)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [search])

  const fetchItems = useCallback(async (p: number) => {
    setLoading(true)
    const params = new URLSearchParams({
      page: String(p),
      limit: '20',
      filter,
    })
    if (activeTag) params.set('tag', activeTag)
    if (debouncedSearch) params.set('q', debouncedSearch)
    try {
      const res = await fetch(`/api/items?${params}`)
      const body = await res.json()
      if (body.success) {
        setItems(body.data)
        setMeta(body.meta)
      }
    } finally {
      setLoading(false)
    }
  }, [filter, activeTag, debouncedSearch])

  // Reset page and fetch on filter changes
  useEffect(() => {
    setPage(1)
    fetchItems(1)
  }, [filter, activeTag, debouncedSearch]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetchItems(page)
  }, [page]) // eslint-disable-line react-hooks/exhaustive-deps

  function handleTagClick(tag: string) {
    setActiveTag((prev) => (prev === tag ? null : tag))
  }

  async function triggerFetch() {
    await fetch('/api/cron', { method: 'POST' })
  }

  return (
    <div>
      {/* Top controls row */}
      <div className="flex items-center justify-between gap-4 mb-5">
        {/* Filter tabs */}
        <div
          className="flex items-center gap-1 p-1 rounded-lg"
          style={{ background: 'var(--bg-subtle)' }}
        >
          {FILTERS.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              style={{
                fontSize: '0.8125rem',
                fontWeight: filter === value ? 500 : 400,
                color: filter === value ? 'var(--text-primary)' : 'var(--text-secondary)',
                background: filter === value ? 'var(--bg-elevated)' : 'transparent',
                border: 'none',
                borderRadius: '6px',
                padding: '4px 12px',
                cursor: 'pointer',
                boxShadow: filter === value ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                transition: 'all 0.15s',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {/* Search input */}
          <div className="relative">
            <MagnifyingGlass
              size={13}
              style={{
                position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)',
                color: 'var(--text-muted)', pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索..."
              style={{
                paddingLeft: 28, paddingRight: 10, height: 32,
                fontSize: '0.8125rem',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                color: 'var(--text-primary)',
                width: 180,
                outline: 'none',
              }}
            />
          </div>
          {/* Fetch now */}
          <button
            onClick={triggerFetch}
            title="立即抓取"
            style={{
              height: 32, width: 32,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              cursor: 'pointer',
              color: 'var(--text-secondary)',
            }}
          >
            <ArrowsClockwise size={14} />
          </button>
        </div>
      </div>

      {/* Tag filter */}
      <div className="flex items-center gap-1.5 mb-5 flex-wrap">
        {TAGS.map((tag) => (
          <button
            key={tag}
            onClick={() => handleTagClick(tag)}
            style={{
              fontSize: '0.75rem',
              fontWeight: activeTag === tag ? 500 : 400,
              background: activeTag === tag ? 'var(--tag-bg)' : 'var(--bg-subtle)',
              color: activeTag === tag ? 'var(--tag-fg)' : 'var(--text-secondary)',
              border: activeTag === tag ? '1px solid var(--accent)' : '1px solid transparent',
              borderRadius: '5px',
              padding: '3px 9px',
              cursor: 'pointer',
              transition: 'all 0.12s',
            }}
          >
            {tag}
          </button>
        ))}
        {activeTag && (
          <button
            onClick={() => setActiveTag(null)}
            style={{
              fontSize: '0.75rem',
              color: 'var(--text-muted)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '3px 6px',
              textDecoration: 'underline',
            }}
          >
            清除
          </button>
        )}
      </div>

      {/* Count + loading state */}
      <div
        className="flex items-center gap-2 mb-3"
        style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}
      >
        {loading ? (
          <span>加载中...</span>
        ) : (
          <span>共 {meta.total} 条</span>
        )}
      </div>

      {/* Items list */}
      {!loading && items.length === 0 && (
        <div
          style={{
            textAlign: 'center', padding: '48px 0',
            color: 'var(--text-muted)', fontSize: '0.875rem',
          }}
        >
          暂无内容
        </div>
      )}
      <div>
        {items.map((item) => (
          <ItemCard key={item.id} item={item} onTagClick={handleTagClick} />
        ))}
      </div>

      {/* Pagination */}
      {meta.total > meta.limit && (
        <div className="flex items-center justify-center gap-2 mt-6">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            style={{
              padding: '5px 14px', borderRadius: '6px', fontSize: '0.8125rem',
              border: '1px solid var(--border)', background: 'var(--bg-elevated)',
              color: page === 1 ? 'var(--text-muted)' : 'var(--text-primary)',
              cursor: page === 1 ? 'default' : 'pointer',
            }}
          >
            上一页
          </button>
          <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            {page} / {Math.ceil(meta.total / meta.limit)}
          </span>
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={page >= Math.ceil(meta.total / meta.limit)}
            style={{
              padding: '5px 14px', borderRadius: '6px', fontSize: '0.8125rem',
              border: '1px solid var(--border)', background: 'var(--bg-elevated)',
              color: page >= Math.ceil(meta.total / meta.limit) ? 'var(--text-muted)' : 'var(--text-primary)',
              cursor: page >= Math.ceil(meta.total / meta.limit) ? 'default' : 'pointer',
            }}
          >
            下一页
          </button>
        </div>
      )}
    </div>
  )
}
