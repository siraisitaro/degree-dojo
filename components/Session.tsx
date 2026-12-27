'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BEAT, bassPhrase, cadencePhrase, homePhrase, notePhrase, questionPhrase, resolvePhrase } from '@/lib/audio'
import {
  type Attempt, type Item, type Mode,
  LEVELS, MODE_LABEL, findProgression, itemDegree, itemText, nextItem, nextProgression,
} from '@/lib/quiz'
import { type Settings, DEFAULT_SETTINGS, addAttempts, load, updateSettings } from '@/lib/storage'
import { type ChordId, type Degree, KEYS, chordName, commonTones, noteName } from '@/lib/theory'
import Num from './Num'
import Stairs, { type Mark } from './Stairs'
import { FN_FILL, fnOf } from './colors'
import { usePhrase } from './usePhrase'

const ROUND = 10

/** 問題の前に鳴らす基準。同じキーが続くときは short で待ち時間を減らす */
type Cue = 'full' | 'short' | 'none'

interface Question {
  key: number
  items: Item[]
  octave: number
}

export default function Session({ mode, level }: { mode: Mode; level: number }) {
  const lv = LEVELS[mode][level]
  const seventh = !!lv.seventh
  const size = mode === 'prog' ? 4 : 1

  const [q, setQ] = useState<Question | null>(null)
  const [given, setGiven] = useState<Item[]>([])
  const [checked, setChecked] = useState(false)
  const [results, setResults] = useState<{ q: Question; given: Item[] }[]>([])
  const [finished, setFinished] = useState(false)
  const settings = useRef<Settings>(DEFAULT_SETTINGS)
  const attempts = useRef<Attempt[]>([])
  const recent = useRef<Item[]>([])
  const { step, run, halt } = usePhrase()

  const beat = () => BEAT[settings.current.tempo]

  const itemsPhrase = useCallback(
    (question: Question, items: Item[]) =>
      mode === 'note'
        ? notePhrase(question.key, Number(items[0]) as Degree, question.octave, beat())
        : questionPhrase(question.key, items as ChordId[], seventh, beat()),
    [mode, seventh],
  )

  const ask = useCallback(
    (question: Question, cue: Cue) => {
      const body = { tag: 'q', phrase: itemsPhrase(question, question.items) }
      if (cue === 'full') void run([{ tag: 'key', phrase: cadencePhrase(question.key, beat()) }, body])
      else if (cue === 'short') void run([{ tag: 'base', phrase: homePhrase(question.key, beat()) }, body])
      else void run([body])
    },
    [itemsPhrase, run],
  )

  const next = useCallback(
    (prev: Question | null) => {
      const { keyMode } = settings.current
      const randomKey = () => {
        const k = Math.floor(Math.random() * 11)
        return prev && k >= prev.key ? k + 1 : k
      }
      const key = keyMode === 'fixed' ? 0 : keyMode === 'session' && prev ? prev.key : randomKey()
      const items =
        mode === 'prog'
          ? nextProgression(lv, attempts.current, prev?.items ?? null)
          : [nextItem(mode, lv, attempts.current, recent.current)]
      if (mode !== 'prog') recent.current.push(items[0])
      const question = { key, items, octave: lv.wide ? Math.floor(Math.random() * 3) - 1 : 0 }
      setQ(question)
      setGiven([])
      setChecked(false)
      ask(question, prev?.key === key ? 'short' : 'full')
    },
    [ask, lv, mode],
  )

  const begin = useCallback(() => {
    const s = load()
    settings.current = updateSettings({ lastMode: mode, lastLevel: { ...s.settings.lastLevel, [mode]: level } })
    attempts.current = s.attempts
    recent.current = []
    setResults([])
    setFinished(false)
    next(null)
  }, [level, mode, next])

  // 一覧から来たときはすぐ鳴らせる。直接開いたときは、音を出す許可のためにタップが要る
  const started = useRef(false)
  useEffect(() => {
    if (started.current || !navigator.userActivation?.hasBeenActive) return
    started.current = true
    begin()
  }, [begin])

  const advance = () => {
    if (results.length >= ROUND) {
      halt()
      setFinished(true)
    } else next(q)
  }

  // 正解したら自動で次へ。聴き直しなど何か操作したら、じっくり聴きたい合図とみなして止める
  const [auto, setAuto] = useState(false)
  const advanceRef = useRef(advance)
  useEffect(() => {
    advanceRef.current = advance
  })
  useEffect(() => {
    if (!auto) return
    const wait = mode === 'prog' ? 2600 : mode === 'chord' ? 1300 : 2400
    const id = setTimeout(() => {
      setAuto(false)
      if (!document.hidden) advanceRef.current()
    }, wait)
    return () => clearTimeout(id)
  }, [auto, mode])

  const hear = (fn: () => void) => () => {
    setAuto(false)
    fn()
  }

  const check = (answer: Item[]) => {
    if (!q) return
    const now = Date.now()
    attempts.current = addAttempts(q.items.map((a, i) => ({ t: now, mode, level, a, g: answer[i] })))
    setResults((r) => [...r, { q, given: answer }])
    setChecked(true)
    setAuto(settings.current.autoNext && q.items.every((a, i) => a === answer[i]))
    if (mode === 'note') {
      void run([{ tag: 'home', phrase: resolvePhrase(q.key, Number(q.items[0]) as Degree, q.octave, beat()) }])
    } else {
      halt()
    }
  }

  const tap = (item: Item) => {
    if (!q) return
    // 答えたあとは、同じキーで好きな番号を鳴らして確かめられる
    if (checked) {
      setAuto(false)
      void run([{ tag: 'try', phrase: itemsPhrase(q, [item]) }])
      return
    }
    if (given.length >= size) return
    const answer = [...given, item]
    setGiven(answer)
    if (size === 1) check(answer)
  }

  if (!q) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
        <h1 className="text-xl font-black">
          {MODE_LABEL[mode]} Lv.{level + 1} {lv.title}
        </h1>
        <button type="button" onClick={begin} className="w-full rounded-lg bg-ink py-4 text-lg font-bold text-card">
          音を出して始める
        </button>
        <Link href="/" className="p-3 font-bold text-sub">
          一覧に戻る
        </Link>
      </main>
    )
  }

  if (finished) return <Result mode={mode} level={level} results={results} onAgain={begin} />

  const listeningKey = step?.tag === 'key' || step?.tag === 'base'
  const right = checked && q.items.every((a, i) => a === given[i])
  const count = checked ? results.length : results.length + 1
  const label = (item: Item) => itemText(mode, item, seventh)
  const real = (item: Item) =>
    mode === 'note' ? noteName(q.key, Number(item) as Degree) : chordName(q.key, item as ChordId, seventh)
  const marks: Record<string, Mark> =
    checked && size === 1 ? { [given[0]]: 'wrong' as Mark, [q.items[0]]: 'right' as Mark } : {}
  const known = mode === 'prog' ? findProgression(q.items) : undefined

  return (
    <main className="flex min-h-dvh flex-col px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
      <header className="flex items-center justify-between">
        <Link href="/" className="-ml-2 flex min-h-11 items-center px-2 font-bold text-sub">
          やめる
        </Link>
        <p className="text-sm font-bold">
          {MODE_LABEL[mode]} Lv.{level + 1}
        </p>
        <p className="font-num font-bold" aria-label={`${ROUND}問中 ${count}問目`}>
          {count}/{ROUND}
        </p>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center gap-3 py-2 text-center" aria-live="polite">
        {listeningKey ? (
          <>
            <p className="font-bold text-sub">{step.tag === 'key' ? 'キーを耳に入れる' : 'これが1'}</p>
            <p className="font-num text-5xl font-extrabold">
              {(step.tag === 'key' ? ['1', '4', '5', '1'] : ['1']).map((n, i) => (
                <span key={i} className={`mx-2 ${i === step.index ? '' : 'opacity-20'}`}>
                  {n}
                </span>
              ))}
            </p>
          </>
        ) : mode === 'prog' ? (
          <Slots
            q={q}
            given={given}
            checked={checked}
            seventh={seventh}
            playing={step?.tag === 'q' || step?.tag === 'mine' || step?.tag === 'bass' ? step.index : null}
            real={real}
            onPlay={(i) => hear(() => void run([{ tag: 'one', phrase: itemsPhrase(q, [q.items[i]]) }]))()}
          />
        ) : checked ? (
          <>
            <p className="text-lg font-bold">{right ? `○ 正解 ${label(q.items[0])}` : `× 答えは ${label(q.items[0])}`}</p>
            <p className="text-7xl [@media(max-height:720px)]:hidden">
              <Num mode={mode} item={q.items[0]} seventh={seventh} />
            </p>
            <p className="text-sub">
              キー {KEYS[q.key]} の {label(q.items[0])} は {real(q.items[0])}
            </p>
          </>
        ) : (
          <>
            <p className="font-num text-7xl font-extrabold leading-none">?</p>
            <p className="text-sub">{mode === 'note' ? 'この音は何番？' : 'このコードは何番？'}</p>
          </>
        )}

        {checked && known && (
          <p className="text-sm">
            <span className="font-bold">{known.name}</span>
            <span className="mt-1 block text-sub">{known.note}</span>
          </p>
        )}
        {checked && mode === 'chord' && !right && <Tip a={q.items[0]} g={given[0]} />}
      </section>

      <p className="mb-2 h-5 text-center text-sm font-bold">
        {checked && step?.tag === 'mine' && `♪ 自分の答え ${given.map(label).join(' ')}`}
        {checked && !right && step?.tag === 'q' && `♪ 正解 ${q.items.map(label).join(' ')}`}
        {checked && !step && !right && mode !== 'prog' && (
          <span className="font-normal text-sub">番号を押すと、このキーで鳴ります</span>
        )}
      </p>
      <div className={`mb-3 grid gap-2 ${mode === 'note' ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {checked && !right ? (
          <Sub
            onClick={() =>
              void run([
                { tag: 'mine', phrase: itemsPhrase(q, given) },
                { tag: 'q', phrase: itemsPhrase(q, q.items) },
              ])
            }
          >
            聴き比べる
          </Sub>
        ) : (
          <Sub onClick={hear(() => ask(q, 'full'))}>キーから</Sub>
        )}
        <Sub onClick={hear(() => ask(q, 'none'))}>{checked && !right ? '正解だけ' : 'もう一度'}</Sub>
        {mode !== 'note' && (
          <Sub onClick={hear(() => void run([{ tag: 'bass', phrase: bassPhrase(q.key, q.items as ChordId[], beat()) }]))}>
            低音だけ
          </Sub>
        )}
      </div>

      {!(checked && mode === 'prog') && (
        <Stairs
          mode={mode}
          pool={lv.pool}
          seventh={seventh}
          marks={marks}
          disabled={listeningKey || (!checked && given.length >= size)}
          onTap={tap}
        />
      )}

      <div className="sticky bottom-0 mt-2 flex h-[4.5rem] gap-2 bg-ground py-2">
        {checked ? (
          <Main onClick={hear(advance)}>{results.length >= ROUND ? '結果を見る' : '次の問題'}</Main>
        ) : mode === 'prog' ? (
          <>
            <button
              type="button"
              disabled={given.length === 0}
              onClick={() => setGiven(given.slice(0, -1))}
              className="rounded-lg border-2 border-line px-5 font-bold disabled:opacity-40"
            >
              1つ消す
            </button>
            <Main disabled={given.length < size} onClick={() => check(given)}>
              答え合わせ
            </Main>
          </>
        ) : null}
      </div>
    </main>
  )
}

function Main(props: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" {...props} className="flex-1 rounded-lg bg-ink text-lg font-bold text-card disabled:opacity-30" />
  )
}

function Sub(props: { onClick: () => void; children: React.ReactNode }) {
  return <button type="button" {...props} className="min-h-12 rounded-lg bg-card text-sm font-bold ring-1 ring-line" />
}

/** 間違えた2つのコードがなぜ似て聴こえるか */
function Tip({ a, g }: { a: Item; g: Item }) {
  const common = commonTones(a as ChordId, g as ChordId)
  const sameRoot = itemDegree('chord', a) === itemDegree('chord', g)
  return (
    <p className="max-w-xs text-balance text-sm text-sub">
      {sameRoot
        ? `${itemText('chord', a)}と${itemText('chord', g)}は土台の音が同じ。明るいか暗いかだけが違う。`
        : common >= 2
          ? `${itemText('chord', a)}と${itemText('chord', g)}は3音のうち2音が同じ。「低音だけ」で聴くと違いがわかる。`
          : `${itemText('chord', a)}と${itemText('chord', g)}を聴き比べて、低い音の位置の違いを確かめる。`}
    </p>
  )
}

interface SlotsProps {
  q: Question
  given: Item[]
  checked: boolean
  seventh: boolean
  playing: number | null
  real: (item: Item) => string
  onPlay: (i: number) => void
}

function Slots({ q, given, checked, seventh, playing, real, onPlay }: SlotsProps) {
  const hits = q.items.filter((a, i) => a === given[i]).length
  return (
    <div className="w-full">
      <p className="mb-3 font-bold">
        {checked ? (hits === 4 ? '○ 4つとも正解' : `4つ中 ${hits}つ正解`) : '4つのコードを順番に'}
      </p>
      <ol className="grid grid-cols-4 gap-2">
        {q.items.map((a, i) => {
          const item = checked ? a : given[i]
          const ok = a === given[i]
          return (
            <li key={i}>
              <button
                type="button"
                disabled={!checked}
                onClick={() => onPlay(i)}
                aria-label={
                  checked
                    ? `${i + 1}番目 正解は${itemText('prog', a, seventh)}。押すと鳴る`
                    : `${i + 1}番目 ${item ? itemText('prog', item, seventh) : '未回答'}`
                }
                className={`flex h-20 w-full items-center justify-center rounded-lg text-4xl ${
                  item ? FN_FILL[fnOf('prog', item)] : 'border-2 border-dashed border-line'
                } ${playing === i ? 'ring-4 ring-ink' : ''}`}
              >
                {item && <Num mode="prog" item={item} seventh={seventh} />}
              </button>
              {checked && (
                <p className="mt-1.5 text-sm">
                  <span className="block font-bold">{real(a)}</span>
                  <span className="text-sub">{ok ? '○' : `× ${itemText('prog', given[i], seventh)}`}</span>
                </p>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

interface ResultProps {
  mode: Mode
  level: number
  results: { q: Question; given: Item[] }[]
  onAgain: () => void
}

function Result({ mode, level, results, onAgain }: ResultProps) {
  const lv = LEVELS[mode][level]
  const pairs = results.flatMap((r) => r.q.items.map((a, i) => ({ a, g: r.given[i] })))
  const wrong = pairs.filter((p) => p.a !== p.g)
  const rate = 1 - wrong.length / pairs.length
  const perfect = results.filter((r) => r.q.items.every((a, i) => a === r.given[i])).length
  const canGoUp = rate >= 0.8 && level + 1 < LEVELS[mode].length
  const grouped = [...new Set(wrong.map((w) => `${w.a}>${w.g}`))].map((k) => {
    const [a, g] = k.split('>')
    return { a, g, n: wrong.filter((w) => w.a === a && w.g === g).length }
  })
  const text = (i: Item) => itemText(mode, i, lv.seventh)

  return (
    <main className="flex min-h-dvh flex-col px-4 pb-6 pt-10">
      <h1 className="text-sm font-bold text-sub">
        {MODE_LABEL[mode]} Lv.{level + 1} {lv.title}
      </h1>
      <p className="mt-2 font-num text-7xl font-extrabold">
        {perfect}
        <span className="text-3xl">/{results.length}</span>
      </p>
      {mode === 'prog' && (
        <p className="mt-1 text-sub">
          コード単位では {pairs.length - wrong.length}/{pairs.length}
        </p>
      )}

      <section className="mt-8 flex-1">
        {grouped.length === 0 ? (
          <p>全問正解。</p>
        ) : (
          <>
            <h2 className="mb-2 font-bold">取り違えたもの</h2>
            <ul className="divide-y divide-line">
              {grouped.sort((x, y) => y.n - x.n).map((w) => (
                <li key={`${w.a}${w.g}`} className="flex justify-between py-2.5">
                  <span>
                    <b className="font-num">{text(w.a)}</b> を <b className="font-num">{text(w.g)}</b> と答えた
                  </span>
                  <span className="text-sub">{w.n}回</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-sub">次の10問では、間違えたものが多めに出ます。</p>
          </>
        )}
      </section>

      <div className="mt-6 space-y-2">
        {canGoUp && (
          <Link
            href={`/play/?mode=${mode}&level=${level + 1}`}
            replace
            className="block rounded-lg bg-ink py-4 text-center text-lg font-bold text-card"
          >
            Lv.{level + 2} に進む
          </Link>
        )}
        <button
          type="button"
          onClick={onAgain}
          className={`w-full rounded-lg py-4 text-lg font-bold ${canGoUp ? 'bg-card ring-1 ring-line' : 'bg-ink text-card'}`}
        >
          もう10問
        </button>
        <Link href="/" className="block py-3 text-center font-bold text-sub">
          一覧に戻る
        </Link>
      </div>
    </main>
  )
}
