'use client'

import { useCallback, useRef, useState } from 'react'
import { BEAT, chordPhrase, rootPhrase } from '@/lib/audio'
import { type Item, type Level, itemText, keyCandidates, nextKey, nextKeyProgression } from '@/lib/quiz'
import { ALL_KEYS, DEFAULT_SETTINGS, addAttempts, load, updateSettings } from '@/lib/storage'
import { type ChordId, type Degree, KEYS, chordName, voiceAll } from '@/lib/theory'
import Num from './Num'
import Result from './Result'
import SessionHeader from './SessionHeader'
import StartScreen from './StartScreen'
import { Main, Sub } from './buttons'
import { FN_FILL, fnOf } from './colors'
import { useAutoStart } from './useAutoStart'
import { usePhrase } from './usePhrase'

// A B C だと音名とまぎらわしいので避ける
const NAMES = ['ア', 'イ', 'ウ', 'エ', 'オ']

interface Question {
  key: number
  items: Item[]
  candidates: Degree[]
}

/** キーを教えずに進行を鳴らし、どの音が1かを耳で選ぶ */
export default function KeySession({ level, lv }: { level: number; lv: Level }) {
  const [q, setQ] = useState<Question | null>(null)
  const [picked, setPicked] = useState<Degree | null>(null)
  const [checked, setChecked] = useState(false)
  const [answers, setAnswers] = useState<Item[]>([])
  const [finished, setFinished] = useState(false)
  const beat = useRef<number>(BEAT.normal)
  // Lv.1 で条件に合う進行は10通りしかないので、避けるのは直近5問まで
  const used = useRef<Item[][]>([])
  const { step, run, halt } = usePhrase()
  const [round, setRound] = useState(DEFAULT_SETTINGS.count)

  const progression = (question: Question) => chordPhrase(voiceAll(question.key, question.items as ChordId[]), beat.current)
  const root = (question: Question, d: Degree) => rootPhrase(question.key, d, beat.current)

  const listen = useCallback(
    (question: Question) => {
      const ids = [...question.items, ...question.items] as ChordId[]
      void run([{ tag: 'q', phrase: chordPhrase(voiceAll(question.key, ids), beat.current) }])
    },
    [run],
  )

  const next = useCallback(
    (prev: Question | null) => {
      const items = nextKeyProgression(level, used.current)
      used.current = [...used.current, items].slice(-5)
      const question = {
        // キーが絞られていると1を覚えてしまうので、ここだけはいつも全部のキーから
        key: nextKey(ALL_KEYS, prev && prev.key),
        items,
        candidates: keyCandidates(level),
      }
      setQ(question)
      setPicked(null)
      setChecked(false)
      listen(question)
    },
    [level, listen],
  )

  const begin = useCallback(() => {
    const s = load().settings
    updateSettings({ lastMode: 'key', lastLevel: { ...s.lastLevel, key: level } })
    beat.current = BEAT[s.tempo]
    setRound(s.count)
    setAnswers([])
    setFinished(false)
    next(null)
  }, [level, next])
  useAutoStart(begin)

  if (!q) return <StartScreen mode="key" level={level} lv={lv} onStart={begin} />
  if (finished) {
    return (
      <Result
        mode="key"
        level={level}
        lv={lv}
        round={round}
        score={answers.filter((g) => g === '1').length}
        total={answers.length}
        pairs={answers.map((g) => ({ a: '1', g }))}
        onAgain={begin}
      />
    )
  }

  const compare = () => {
    const parts = [{ tag: 'after', phrase: progression(q) }]
    if (picked !== 1) parts.push({ tag: 'mine', phrase: root(q, picked!) })
    parts.push({ tag: 'one', phrase: root(q, 1) })
    void run(parts)
  }

  const check = () => {
    if (picked === null) return
    addAttempts([{ t: Date.now(), mode: 'key', level, a: '1', g: `${picked}` }])
    setAnswers([...answers, `${picked}`])
    setChecked(true)
    compare()
  }

  const last = round > 0 && answers.length >= round
  const end = () => {
    halt()
    setFinished(true)
  }
  const advance = () => (last ? end() : next(q))

  const count = checked ? answers.length : answers.length + 1
  const right = picked === 1
  const bar = step && (step.tag === 'q' || step.tag === 'after') ? step.index % 4 : null

  return (
    <main className="flex min-h-dvh flex-col px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
      <SessionHeader mode="key" level={level} count={count} round={round} onEnd={answers.length > 0 ? end : undefined} />

      <section className="flex flex-1 flex-col items-center justify-center gap-4 text-center" aria-live="polite">
        <p className="text-lg font-bold">
          {checked
            ? right
              ? `○ 正解。1は ${KEYS[q.key]}`
              : `× 選んだのは${picked}の音。1は ${KEYS[q.key]}`
            : '帰ってきた感じがする音はどれ？'}
        </p>
        <ol className="grid w-full grid-cols-4 gap-2">
          {q.items.map((item, i) => (
            <li
              key={i}
              aria-label={checked ? itemText('key', item) : `${i + 1}番目のコード`}
              className={`flex h-20 flex-col items-center justify-center gap-1 rounded-lg text-3xl ${
                checked ? FN_FILL[fnOf('key', item)] : 'bg-card ring-1 ring-line'
              } ${bar === i ? '!ring-4 !ring-ink' : ''}`}
            >
              {checked && (
                <>
                  <Num mode="key" item={item} />
                  <span className="text-xs font-bold">{chordName(q.key, item as ChordId)}</span>
                </>
              )}
            </li>
          ))}
        </ol>
        <p className="h-10 max-w-xs text-balance text-sm text-sub">
          {checked
            ? step?.tag === 'mine'
              ? `♪ 選んだ音（${picked}）`
              : step?.tag === 'one'
                ? '♪ これが1'
                : ''
            : '進行を口ずさんで、最後に落ち着きたくなる音を探す。候補は押すと鳴ります。'}
        </p>
      </section>

      <div className="mb-3 grid grid-cols-1">
        {checked ? <Sub onClick={compare}>もう一度確かめる</Sub> : <Sub onClick={() => listen(q)}>進行をもう一度</Sub>}
      </div>

      <div className="flex gap-2">
        {q.candidates.map((d, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={picked === d}
            aria-label={checked ? `${NAMES[i]} ${d}の音` : `候補${NAMES[i]}`}
            onClick={() => {
              if (!checked) setPicked(d)
              void run([{ tag: 'root', phrase: root(q, d) }])
            }}
            className={`flex h-28 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-2xl font-bold ${
              checked && d === 1 ? 'bg-fnT text-white' : 'bg-card ring-1 ring-line'
            } ${picked === d ? '!ring-4 !ring-ink' : ''}`}
          >
            {checked ? <span className="font-num text-3xl font-extrabold">{d}</span> : NAMES[i]}
            {checked && picked === d && <span className="text-base leading-none">{right ? '○' : '×'}</span>}
          </button>
        ))}
      </div>

      <div className="sticky bottom-0 mt-2 flex h-[4.5rem] gap-2 bg-ground py-2">
        {checked ? (
          <Main onClick={advance}>{last ? '結果を見る' : '次の問題'}</Main>
        ) : (
          <Main disabled={picked === null} onClick={check}>
            これが1
          </Main>
        )}
      </div>
    </main>
  )
}
