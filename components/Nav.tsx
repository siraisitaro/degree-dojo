'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { href: '/', label: '練習' },
  { href: '/learn/', label: '学ぶ' },
  { href: '/stats/', label: '成績' },
]

export default function Nav() {
  const path = usePathname()
  return (
    <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-md grid-cols-3">
        {TABS.map((t) => {
          const on = path.replace(/^\/make\/?$/, '/learn').replace(/\/$/, '') === t.href.replace(/\/$/, '')
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? 'page' : undefined}
              className={`py-4 text-center text-sm font-bold ${on ? 'text-ink shadow-[inset_0_3px_0_rgb(var(--ink))]' : 'text-sub'}`}
            >
              {t.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
