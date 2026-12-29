'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  type Band, BEAT, bandPhrase, bassPhrase, cadencePhrase, homePhrase, newBand, notePhrase, questionPhrase, resolvePhrase,
} from '@/lib/audio'
import {
  type Attempt, type Item, type Mode,
  LEVELS, MODE_LABEL, findProgression, itemDegree, itemText, nextItem, nextProgression, roundOf,
} from '@/lib/quiz'
import { type Settings, DEFAULT_SETTINGS, addAttempts, load, updateSettings } from '@/lib/storage'
import { type ChordId, type Degree, KEYS, chordName, commonTones, noteName } from '@/lib/theory'
import Num from './Num'
import Result from './Result'
import Stairs, { type Mark } from './Stairs'
import StartScreen from './StartScreen'
import { Main, Sub } from './buttons'
import { FN_FILL, fnOf } from './colors'
import { useAutoStart } from './useAutoStart'
import { usePhrase } from './usePhrase'

/** 問題の前に鳴らす基準。同じキーが続くときは short で待ち時間を減らす */
type Cue = 'full' | 'short' | 'none'

interface Question {
  key: number
  items: Item[]
  octave: number
  band: Band
}

export default function Session({ mode, level }: { mode: Mode; level: number }) {
  const lv = LEVELS[mode][level]
  const seventh = !!lv.seventh
  const size = mode === 'prog' || mode === 'flow' ? 4 : 1
  const round = roundOf(mode)

  const [q, setQ] = useState<Question | null>(null)
  const [given, setGiven] = useState<Item[]>([])
  const [checked, setChecked] = useState(false)
  const [results, setResults] = useState<{ q: Question; given: Item[]; ms?: number }[]>([])
  const [finished, setFinished] = useState(false)
  const settings = useRef<Settings>(DEFAULT_SETTINGS)
  const attempts = useRef<Attempt[]>([])
  const recent = useRef<Item[]>([])
  const used = useRef<Item[][]>([])
  const { step, run, halt } = usePhrase()

  const beat = () => BEAT[settings.current.tempo]

  // 問題のコードが鳴り始めた時刻。答えるまでの速さを測る
  const heardAt = useRef<number | null>(null)
  useEffect(() => {
    if (step?.tag === 'q') heardAt.current ??= performance.now()
  }, [step])

  const itemsPhrase = useCallback(
    (question: Question, items: Item[]) =>
      mode === 'note'
        ? notePhrase(question.key, Number(items[0]) as Degree, question.octave, beat())
        : questionPhrase(question.key, items as ChordId[], seventh, beat()),
    [mode, seventh],
  )

  const ask = useCallback(
    (question: Question, cue: Cue) => {
      const phrase =
        mode === 'flow'
          ? bandPhrase(question.key, question.items as ChordId[], seventh, lv.bpm! / beat(), question.band, !!lv.lead)
          : itemsPhrase(question, question.items)
      const body = { tag: 'q', phrase }
      if (cue === 'full') void run([{ tag: 'key', phrase: cadencePhrase(question.key, beat()) }, body])
      else if (cue === 'short') void run([{ tag: 'base', phrase: homePhrase(question.key, beat()) }, body])
      else void run([body])
    },
    [itemsPhrase, lv, mode, run, seventh],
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
        size === 4
          ? nextProgression(lv, attempts.current, used.current)
          : [nextItem(mode, lv, attempts.current, recent.current)]
      if (size === 1) recent.current.push(items[0])
      else used.current.push(items)
      const question = { key, items, octave: lv.wide ? Math.floor(Math.random() * 3) - 1 : 0, band: newBand() }
      heardAt.current = null
      setQ(question)
      setGiven([])
      setChecked(false)
      ask(question, prev?.key === key ? 'short' : 'full')
    },
    [ask, lv, mode, size],
  )

  const begin = useCallback(() => {
    const s = load()
    settings.current = updateSettings({ lastMode: mode, lastLevel: { ...s.settings.lastLevel, [mode]: level } })
    attempts.current = s.attempts
    recent.current = []
    // 直前の回の最後とも重ならないようにする
    used.current = used.current.slice(-1)
    setResults([])
    setFinished(false)
    next(null)
  }, [level, mode, next])

  useAutoStart(begin)

  const advance = () => {
    if (results.length >= round) {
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
    const wait = size === 4 ? 2600 : mode === 'chord' ? 1300 : 2400
    const id = setTimeout(() => {
      setAuto(false)
      if (!document.hidden) advanceRef.current()
    }, wait)
    return () => clearTimeout(id)
  }, [auto, mode, size])

  const hear = (fn: () => void) => () => {
    setAuto(false)
    fn()
  }

  const check = (answer: Item[]) => {
    if (!q) return
    const now = Date.now()
    const ms = size === 1 && heardAt.current !== null ? Math.round(performance.now() - heardAt.current) : undefined
    attempts.current = addAttempts(q.items.map((a, i) => ({ t: now, mode, level, a, g: answer[i], ms })))
    setResults((r) => [...r, { q, given: answer, ms }])
    setChecked(true)
    setAuto(settings.current.autoNext && q.items.every((a, i) => a === answer[i]))
    if (mode === 'note') {
      void run([{ tag: 'home', phrase: resolvePhrase(q.key, Number(q.items[0]) as Degree, q.octave, beat()) }])
    } else {
      halt()
    }
  }

  // 次に書き込む枠。流しでは、いま鳴っている小節。番号は空文字なら未回答
  const firstEmpty = Array.from({ length: size }, (_, i) => given[i] ?? '').indexOf('')
  const cursor = mode === 'flow' && step?.tag === 'q' ? step.index % 4 : firstEmpty
  const full = size === 4 && firstEmpty === -1

  const tap = (item: Item) => {
    if (!q) return
    // 答えたあとは、同じキーで好きな番号を鳴らして確かめられる
    if (checked) {
      setAuto(false)
      void run([{ tag: 'try', phrase: itemsPhrase(q, [item]) }])
      return
    }
    if (size === 1) {
      if (given.length > 0) return
      setGiven([item])
      check([item])
      return
    }
    if (cursor === -1) return
    const answer = Array.from({ length: size }, (_, i) => (i === cursor ? item : (given[i] ?? '')))
    setGiven(answer)
  }

  if (!q) return <StartScreen mode={mode} level={level} onStart={begin} />

  if (finished) {
    return (
      <Result
        mode={mode}
        level={level}
        score={results.filter((r) => r.q.items.every((a, i) => a === r.given[i])).length}
        total={results.length}
        pairs={results.flatMap((r) => r.q.items.map((a, i) => ({ a, g: r.given[i], ms: r.ms })))}
        onAgain={begin}
      />
    )
  }

  const listeningKey = step?.tag === 'key' || step?.tag === 'base'
  const right = checked && q.items.every((a, i) => a === given[i])
  const count = checked ? results.length : results.length + 1
  const label = (item: Item) => itemText(mode, item, seventh)
  const real = (item: Item) =>
    mode === 'note' ? noteName(q.key, Number(item) as Degree) : chordName(q.key, item as ChordId, seventh)
  const marks: Record<string, Mark> =
    checked && size === 1 ? { [given[0]]: 'wrong' as Mark, [q.items[0]]: 'right' as Mark } : {}
  const known = size === 4 ? findProgression(q.items) : undefined

  return (
    <main className="flex min-h-dvh flex-col px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
      <header className="flex items-center justify-between">
        <Link href="/" className="-ml-2 flex min-h-11 items-center px-2 font-bold text-sub">
          やめる
        </Link>
        <p className="text-sm font-bold">
          {MODE_LABEL[mode]} Lv.{level + 1}
        </p>
        <p className="font-num font-bold" aria-label={`${round}問中 ${count}問目`}>
          {count}/{round}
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
        ) : size === 4 ? (
          <Slots
            q={q}
            given={given}
            checked={checked}
            seventh={seventh}
            title={
              mode === 'flow'
                ? step?.tag === 'q'
                  ? `${step.index < 4 ? '1' : '2'}周目 鳴っているコードの番号を押す`
                  : '空いた枠は、もう一度聴いて埋める'
                : '4つのコードを順番に'
            }
            playing={step && ['q', 'mine', 'bass'].includes(step.tag) ? step.index % 4 : null}
            real={real}
            onClear={(i) => setGiven(given.map((g, j) => (j === i ? '' : g)))}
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
        {checked && !step && !right && size === 1 && (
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

      {!(checked && size === 4) && (
        <Stairs
          mode={mode}
          pool={lv.pool}
          seventh={seventh}
          marks={marks}
          disabled={listeningKey || (!checked && size === 4 && cursor === -1)}
          onTap={tap}
        />
      )}

      <div className="sticky bottom-0 mt-2 flex h-[4.5rem] gap-2 bg-ground py-2">
        {checked ? (
          <Main onClick={hear(advance)}>{results.length >= round ? '結果を見る' : '次の問題'}</Main>
        ) : size === 4 ? (
          <>
            <button
              type="button"
              disabled={!given.some(Boolean)}
              onClick={() => setGiven([])}
              className="rounded-lg border-2 border-line px-5 font-bold disabled:opacity-40"
            >
              全部消す
            </button>
            <Main disabled={!full} onClick={() => check(given)}>
              答え合わせ
            </Main>
          </>
        ) : null}
      </div>
    </main>
  )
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
  title: string
  playing: number | null
  real: (item: Item) => string
  onPlay: (i: number) => void
  onClear: (i: number) => void
}

function Slots({ q, given, checked, seventh, title, playing, real, onPlay, onClear }: SlotsProps) {
  const hits = q.items.filter((a, i) => a === given[i]).length
  return (
    <div className="w-full">
      <p className="mb-3 font-bold">
        {checked ? (hits === 4 ? '○ 4つとも正解' : `4つ中 ${hits}つ正解`) : title}
      </p>
      <ol className="grid grid-cols-4 gap-2">
        {q.items.map((a, i) => {
          const item = checked ? a : given[i]
          const ok = a === given[i]
          return (
            <li key={i}>
              <button
                type="button"
                disabled={!item}
                onClick={() => (checked ? onPlay(i) : onClear(i))}
                aria-label={
                  checked
                    ? `${i + 1}番目 正解は${itemText('prog', a, seventh)}。押すと鳴る`
                    : `${i + 1}番目 ${item ? `${itemText('prog', item, seventh)}。押すと消える` : '未回答'}`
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
