'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { type Phrase, latency, play, stop } from '@/lib/audio'

/** 再生と、いま鳴っている番号(step)の追跡。画面を離れたら止める */
export function usePhrase() {
  const [step, setStep] = useState<{ tag: string; index: number } | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  const clear = useCallback(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }, [])

  const halt = useCallback(() => {
    clear()
    stop()
    setStep(null)
  }, [clear])

  /** 複数のフレーズを続けて鳴らす */
  const run = useCallback(
    async (parts: { tag: string; phrase: Phrase }[]) => {
      clear()
      const merged: Phrase = { notes: [], steps: [], length: 0 }
      const marks: { tag: string; index: number; at: number }[] = []
      for (const { tag, phrase } of parts) {
        const off = merged.length
        merged.notes.push(...phrase.notes.map((n) => ({ ...n, at: n.at + off })))
        phrase.steps.forEach((at, index) => marks.push({ tag, index, at: at + off }))
        merged.length += phrase.length
      }
      setStep(marks[0])
      await play(merged)
      clear()
      const late = latency() * 1000
      timers.current = [
        ...marks.slice(1).map((m) => setTimeout(() => setStep(m), m.at * 1000 + late)),
        setTimeout(() => setStep(null), merged.length * 1000 + late),
      ]
    },
    [clear],
  )

  useEffect(() => {
    const onHide = () => document.hidden && halt()
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      clear()
      stop()
    }
  }, [clear, halt])

  return { step, run, halt }
}
