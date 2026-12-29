'use client'

import Link from 'next/link'
import { useState } from 'react'
import KeySelect from '@/components/KeySelect'
import Nav from '@/components/Nav'
import Num from '@/components/Num'
import Segmented from '@/components/Segmented'
import Stairs from '@/components/Stairs'
import { Sub } from '@/components/buttons'
import { FN_FILL, fnOf } from '@/components/colors'
import { usePhrase } from '@/components/usePhrase'
import { BEAT, bandPhrase, questionPhrase } from '@/lib/audio'
import { EXPERIMENTS, PROGRESSIONS, findProgression, itemText } from '@/lib/quiz'
import { type ChordId, BORROWED, CHORDS, DIATONIC, FN_LABEL, chordName, swapText } from '@/lib/theory'

const POOL = [...DIATONIC, ...BORROWED]

/** 4つのコードを並べ、1つだけ入れ替えて前後を聴き比べる */
export default function Make() {
  const [now, setNow] = useState<ChordId[]>(PROGRESSIONS[0].chords)
  // 直前の入れ替えの前の形。1つ違いだけを比べられるよう、1手ぶんだけ持つ
  const [before, setBefore] = useState<ChordId[] | null>(null)
  const [slot, setSlot] = useState(3)
  const [key, setKey] = useState(0)
  const [seventh, setSeventh] = useState(false)
  const [backing, setBacking] = useState<'plain' | 'band'>('plain')
  const { step, run, halt } = usePhrase()

  const plain = (ids: ChordId[]) => questionPhrase(key, ids, seventh, BEAT.normal)
  const listen = (ids: ChordId[]) =>
    void run([
      {
        tag: 'now',
        phrase: backing === 'band' ? bandPhrase(key, ids, seventh, 92, { style: 'block', lead: [] }, false) : plain(ids),
      },
    ])
  const compare = (a: ChordId[], b: ChordId[]) =>
    void run([
      { tag: 'before', phrase: plain(a) },
      { tag: 'now', phrase: plain(b) },
    ])

  const swap = (id: ChordId) => {
    if (id !== now[slot]) setBefore(now)
    const next = now.map((c, i) => (i === slot ? id : c))
    setNow(next)
    listen(next)
  }

  const changed = before ? now.findIndex((c, i) => c !== before[i]) : -1
  const known = findProgression(now)

  return (
    <main className="px-4 pb-28 pt-3">
      <Link href="/learn/" className="-ml-2 inline-flex min-h-11 items-center px-2 font-bold text-sub">
        学ぶに戻る
      </Link>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-black">進行をつくる</h1>
        <KeySelect
          value={key}
          onChange={(k) => {
            halt()
            setKey(k)
          }}
        />
      </div>

      <ol className="grid grid-cols-4 gap-2" aria-label="いまの進行">
        {now.map((c, i) => (
          <li key={i} className="text-center">
            <button
              type="button"
              aria-pressed={slot === i}
              aria-label={`${i + 1}番目 ${itemText('prog', c, seventh)}`}
              onClick={() => {
                setSlot(i)
                void run([{ tag: 'one', phrase: plain([c]) }])
              }}
              className={`flex h-20 w-full items-center justify-center rounded-lg text-4xl ${FN_FILL[fnOf('prog', c)]} ${
                step?.tag === 'now' && step.index % 4 === i ? 'ring-4 ring-ink' : ''
              }`}
            >
              <Num mode="prog" item={c} seventh={seventh} />
            </button>
            <span className="mt-1.5 block text-sm font-bold">{chordName(key, c, seventh)}</span>
            <span className="block whitespace-nowrap text-[11px] tracking-tighter text-sub">{FN_LABEL[CHORDS[c].fn]}</span>
            <span aria-hidden className={`mx-auto mt-1 block h-1 w-8 rounded-full ${slot === i ? 'bg-ink' : ''}`} />
          </li>
        ))}
      </ol>

      <div className="mt-2 min-h-[5.5rem] text-sm">
        {before && changed >= 0 ? (
          <>
            <p className="font-bold">
              {step?.tag === 'before' ? '♪ 替える前 ' : '替える前 '}
              <span className="font-num">
                {before.map((c, i) => (
                  <span
                    key={i}
                    className={`mx-0.5 inline-block rounded px-1.5 py-0.5 ${
                      step?.tag === 'before' && step.index === i ? 'bg-ink text-card' : i === changed ? 'bg-line' : ''
                    }`}
                  >
                    {itemText('prog', c, seventh)}
                  </span>
                ))}
              </span>
            </p>
            <p className="mt-1 text-sub">{swapText(before[changed], now[changed])}</p>
          </>
        ) : (
          <p className="text-sub">替えたい枠を選んで、下の番号を押すと入れ替わります。</p>
        )}
        {known && (
          <p className="mt-1">
            これは<b>{known.name}</b>です。
          </p>
        )}
      </div>

      <div className="mb-3 grid grid-cols-3 gap-2">
        <Sub onClick={() => (step?.tag === 'now' || step?.tag === 'before' ? halt() : listen(now))}>
          {step?.tag === 'now' || step?.tag === 'before' ? '止める' : '聴く'}
        </Sub>
        <Sub disabled={!before} onClick={() => before && compare(before, now)}>
          聴き比べる
        </Sub>
        <Sub
          disabled={!before}
          onClick={() => {
            if (!before) return
            halt()
            setNow(before)
            setBefore(null)
          }}
        >
          前に戻す
        </Sub>
      </div>

      <Stairs mode="chord" pool={POOL} active={now[slot]} onTap={(id) => swap(id as ChordId)} />

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-black">1つ替える実験</h2>
        <ul className="space-y-2">
          {EXPERIMENTS.map((e) => (
            <li key={e.title}>
              <button
                type="button"
                onClick={() => {
                  setBefore(e.before)
                  setNow(e.after)
                  setSlot(e.after.findIndex((c, i) => c !== e.before[i]))
                  setSeventh(false)
                  window.scrollTo({ top: 0 })
                  void run([
                    { tag: 'before', phrase: questionPhrase(key, e.before, false, BEAT.normal) },
                    { tag: 'now', phrase: questionPhrase(key, e.after, false, BEAT.normal) },
                  ])
                }}
                className="w-full rounded-lg bg-card p-3.5 text-left ring-1 ring-line"
              >
                <b className="block">{e.title}</b>
                <span className="text-sm text-sub">{e.note}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 space-y-4">
        <label className="block">
          <span className="mb-2 block text-sm font-bold">定番の進行から始める</span>
          <select
            value={known?.name ?? ''}
            onChange={(e) => {
              const p = PROGRESSIONS.find((x) => x.name === e.target.value)
              if (!p) return
              halt()
              setNow(p.chords)
              setBefore(null)
              setSeventh(!!p.seventh)
              window.scrollTo({ top: 0 })
            }}
            className="min-h-12 w-full rounded-lg border border-line bg-card px-3 font-bold text-ink"
          >
            <option value="" disabled>
              選ぶ
            </option>
            {PROGRESSIONS.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}（{p.chords.map((c) => itemText('prog', c)).join(' ')}）
              </option>
            ))}
          </select>
        </label>
        <div>
          <h2 className="mb-2 text-sm font-bold">響き</h2>
          <Segmented
            label="響き"
            value={seventh ? 'on' : 'off'}
            options={[['off', '3つの音'], ['on', '7thつき']]}
            onChange={(v) => {
              halt()
              setSeventh(v === 'on')
            }}
          />
        </div>
        <div>
          <h2 className="mb-2 text-sm font-bold">聴くときの伴奏</h2>
          <Segmented
            label="聴くときの伴奏"
            value={backing}
            options={[['plain', 'コードだけ'], ['band', 'ドラムとベースつき']]}
            onChange={(v) => {
              halt()
              setBacking(v)
            }}
          />
        </div>
      </section>
      <Nav />
    </main>
  )
}
