'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { type Item, type Level, type Mode, itemText, levelName } from '@/lib/quiz'
import { isCleared, recommend } from '@/lib/stats'
import { load } from '@/lib/storage'

interface Props {
  mode: Mode
  level: number
  lv: Level
  /** 1回の問題数。0 は、やめるまで */
  round: number
  score: number
  total: number
  pairs: { a: Item; g: Item; ms?: number }[]
  onAgain: () => void
}

export default function Result({ mode, level, lv, round, score, total, pairs, onAgain }: Props) {
  const [next, setNext] = useState<{ mode: Mode; level: number; cleared: boolean } | null>(null)
  useEffect(() => {
    const { attempts } = load()
    setNext({ ...recommend(attempts), cleared: isCleared(attempts, mode, level) })
  }, [level, mode])

  const wrong = pairs.filter((p) => p.a !== p.g)
  const grouped = [...new Set(wrong.map((w) => `${w.a}>${w.g}`))]
    .map((k) => {
      const [a, g] = k.split('>')
      return { a, g, n: wrong.filter((w) => w.a === a && w.g === g).length }
    })
    .sort((x, y) => y.n - x.n)
  const text = (i: Item) => itemText(mode, i, lv.seventh)
  const times = pairs.filter((p) => p.a === p.g && p.ms !== undefined).map((p) => p.ms!).sort((x, y) => x - y)
  const other = next && (next.mode !== mode || next.level !== level) ? next : null

  return (
    <main className="flex min-h-dvh flex-col px-4 pb-6 pt-10">
      <h1 className="text-sm font-bold text-sub">
        {levelName(mode, level)} {lv.title}
      </h1>
      <p className="mt-2 font-num text-7xl font-extrabold">
        {score}
        <span className="text-3xl">/{total}</span>
      </p>
      {pairs.length > total && (
        <p className="mt-1 text-sub">
          コード単位では {pairs.length - wrong.length}/{pairs.length}
        </p>
      )}
      {times.length > 0 && (
        <p className="mt-1 text-sub">浮かぶまで {(times[Math.floor(times.length / 2)] / 1000).toFixed(1)}秒</p>
      )}
      {next?.cleared && <p className="mt-3 font-bold">このレベルは卒業です。</p>}

      <section className="mt-8 flex-1">
        {grouped.length === 0 ? (
          <p>全問正解。</p>
        ) : (
          <>
            <h2 className="mb-2 font-bold">{mode === 'key' ? '1と間違えた音' : '取り違えたもの'}</h2>
            <ul className="divide-y divide-line">
              {grouped.map((w) => (
                <li key={`${w.a}${w.g}`} className="flex justify-between py-2.5">
                  <span>
                    {mode === 'key' ? (
                      <b className="font-num">{w.g}</b>
                    ) : (
                      <>
                        <b className="font-num">{text(w.a)}</b> を <b className="font-num">{text(w.g)}</b> と答えた
                      </>
                    )}
                  </span>
                  <span className="text-sub">{w.n}回</span>
                </li>
              ))}
            </ul>
            {mode !== 'key' && <p className="mt-3 text-sm text-sub">次は、間違えたものが多めに出ます。</p>}
          </>
        )}
      </section>

      <div className="mt-6 space-y-2">
        {other && (
          <Link
            href={`/play/?mode=${other.mode}&level=${other.level}`}
            replace
            className="block rounded-lg bg-ink py-4 text-center text-lg font-bold text-card"
          >
            次は {levelName(other.mode, other.level)}
          </Link>
        )}
        <button
          type="button"
          onClick={onAgain}
          className={`w-full rounded-lg py-4 text-lg font-bold ${other ? 'bg-card ring-1 ring-line' : 'bg-ink text-card'}`}
        >
          {round ? `もう${round}問` : 'もう一度'}
        </button>
        <Link href="/" className="block py-3 text-center font-bold text-sub">
          一覧に戻る
        </Link>
      </div>
    </main>
  )
}
