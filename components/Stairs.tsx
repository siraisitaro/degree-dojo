'use client'

import type { Mode } from '@/lib/quiz'
import { itemText } from '@/lib/quiz'
import { type ChordId, BORROWED, DEGREES, DIATONIC, SEMIS, suffixOf } from '@/lib/theory'
import { FN_FILL, fnOf } from './colors'

export type Mark = 'right' | 'wrong'

interface Props {
  mode: Mode
  /** 押せるもの。ここに無い段は輪郭だけ残す */
  pool: string[]
  seventh?: boolean
  marks?: Record<string, Mark>
  active?: string | null
  disabled?: boolean
  onTap: (item: string) => void
}

/** 段の高さを半音の数に比例させた鍵盤。3→4 と 7→1 だけ段差が半分になる */
export default function Stairs({ mode, pool, seventh, marks = {}, active, disabled, onTap }: Props) {
  const main: string[] = mode === 'note' ? DEGREES.map(String) : DIATONIC
  const borrowed = mode === 'note' ? [] : BORROWED.filter((b) => pool.includes(b))
  const dim = Object.keys(marks).length > 0

  const look = (item: string) => {
    const faded = dim && !marks[item]
    const lit = active === item || marks[item]
    return `${FN_FILL[fnOf(mode, item)]} ${faded ? 'opacity-50' : ''} ${
      lit ? 'ring-4 ring-ink' : ''
    } transition-[opacity,transform] duration-100 active:translate-y-0.5`
  }
  const label = (item: string) =>
    `${itemText(mode, item, seventh)}${marks[item] ? (marks[item] === 'right' ? '（正解）' : '（自分の答え）') : ''}`
  const badge = (item: string) =>
    marks[item] && <span className="text-base font-bold leading-none">{marks[item] === 'right' ? '○' : '×'}</span>

  return (
    <div className="select-none">
      {borrowed.length > 0 && (
        <div className="mb-3 grid grid-cols-4 gap-1.5">
          {borrowed.map((item) => (
            <button
              key={item}
              type="button"
              disabled={disabled}
              onClick={() => onTap(item)}
              aria-label={label(item)}
              className={`flex h-12 items-center justify-center gap-1 rounded-md font-num text-2xl font-extrabold ${look(item)}`}
            >
              {itemText(mode, item, seventh)}
              {badge(item)}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-end gap-1.5">
        {main.map((item, i) => {
          // 背の低い画面では段差を詰める
          const height = `calc(68px + ${SEMIS[DEGREES[i]]} * clamp(8px, 1.7dvh, 13px))`
          if (!pool.includes(item)) {
            return (
              <div
                key={item}
                style={{ height }}
                aria-hidden
                className="flex flex-1 justify-center rounded-md border-2 border-line pt-2 font-num text-2xl font-extrabold text-line"
              >
                {DEGREES[i]}
              </div>
            )
          }
          return (
            <button
              key={item}
              type="button"
              style={{ height }}
              disabled={disabled}
              onClick={() => onTap(item)}
              aria-label={label(item)}
              className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-md pt-2 ${look(item)}`}
            >
              <span className="font-num text-3xl font-extrabold leading-none">{DEGREES[i]}</span>
              {mode !== 'note' && (
                <span className="font-num text-xs font-bold leading-none">{suffixOf(item as ChordId, seventh)}</span>
              )}
              {badge(item)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
