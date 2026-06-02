'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Sun, Moon } from '@phosphor-icons/react'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'

const links = [
  { href: '/', label: '资讯' },
  { href: '/digest', label: '日报' },
  { href: '/sources', label: '来源' },
]

export function Nav() {
  const pathname = usePathname()
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return (
    <nav
      style={{
        borderBottom: '1px solid var(--border)',
        background: 'var(--bg-elevated)',
        position: 'sticky',
        top: 0,
        zIndex: 40,
      }}
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-[56px] flex items-center justify-between">
        {/* Left: brand + nav links */}
        <div className="flex items-center gap-6">
          <span
            className="font-semibold tracking-tight"
            style={{ fontSize: '1rem', color: 'var(--text-primary)' }}
          >
            AI Radar
          </span>
          <div className="flex items-center gap-1">
            {links.map(({ href, label }) => {
              const active = pathname === href
              return (
                <Link
                  key={href}
                  href={href}
                  style={{
                    fontSize: '0.875rem',
                    fontWeight: active ? 500 : 400,
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    padding: '4px 10px',
                    borderRadius: '6px',
                    background: active ? 'var(--bg-subtle)' : 'transparent',
                    transition: 'background 0.15s, color 0.15s',
                  }}
                >
                  {label}
                </Link>
              )
            })}
          </div>
        </div>

        {/* Right: theme toggle */}
        <button
          onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          aria-label="切换主题"
          style={{
            width: 32,
            height: 32,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '6px',
            border: '1px solid var(--border)',
            background: 'transparent',
            cursor: 'pointer',
            color: 'var(--text-secondary)',
          }}
        >
          {mounted && resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    </nav>
  )
}
