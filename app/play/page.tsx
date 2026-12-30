'use client'

import { Suspense, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import KeySession from '@/components/KeySession'
import Session from '@/components/Session'
import { type Mode, CUSTOM, LEVELS, MODES, customLevel } from '@/lib/quiz'

function Play() {
  const q = useSearchParams()
  const mode: Mode = MODES.find((m) => m === q.get('mode')) ?? 'chord'
  const n = Number(q.get('level'))
  const pool = q.get('pool')
  const extra = q.get('extra') === '1'
  const custom = useMemo(() => (pool ? customLevel(mode, pool.split(' '), extra) : null), [extra, mode, pool])
  const level = custom ? CUSTOM : Number.isInteger(n) && n >= 0 && n < LEVELS[mode].length ? n : 0
  const lv = custom ?? LEVELS[mode][level]
  const id = `${mode}-${level}-${pool}-${extra}`
  return mode === 'key' ? (
    <KeySession key={id} level={level} lv={lv} />
  ) : (
    <Session key={id} mode={mode} level={level} lv={lv} />
  )
}

export default function PlayPage() {
  return (
    <Suspense>
      <Play />
    </Suspense>
  )
}
