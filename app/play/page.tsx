'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Session from '@/components/Session'
import { type Mode, LEVELS } from '@/lib/quiz'

function Play() {
  const q = useSearchParams()
  const m = q.get('mode')
  const mode: Mode = m === 'note' || m === 'prog' ? m : 'chord'
  const n = Number(q.get('level'))
  const level = Number.isInteger(n) && n >= 0 && n < LEVELS[mode].length ? n : 0
  return <Session key={`${mode}-${level}`} mode={mode} level={level} />
}

export default function PlayPage() {
  return (
    <Suspense>
      <Play />
    </Suspense>
  )
}
