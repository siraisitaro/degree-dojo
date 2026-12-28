'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import KeySession from '@/components/KeySession'
import Session from '@/components/Session'
import { type Mode, LEVELS, MODES } from '@/lib/quiz'

function Play() {
  const q = useSearchParams()
  const mode: Mode = MODES.find((m) => m === q.get('mode')) ?? 'chord'
  const n = Number(q.get('level'))
  const level = Number.isInteger(n) && n >= 0 && n < LEVELS[mode].length ? n : 0
  const id = `${mode}-${level}`
  return mode === 'key' ? <KeySession key={id} level={level} /> : <Session key={id} mode={mode} level={level} />
}

export default function PlayPage() {
  return (
    <Suspense>
      <Play />
    </Suspense>
  )
}
