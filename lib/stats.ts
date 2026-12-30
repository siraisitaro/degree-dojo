import { type Attempt, type Ear, type Item, type Mode, CUSTOM, PATH, earOf } from './quiz'

export const dayKey = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/** 古い順に n 日分の回答数 */
export function lastDays(attempts: Attempt[], n: number, now = Date.now()) {
  const count = new Map<string, number>()
  for (const a of attempts) count.set(dayKey(a.t), (count.get(dayKey(a.t)) ?? 0) + 1)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now)
    d.setDate(d.getDate() - (n - 1 - i))
    return { date: d, count: count.get(dayKey(d.getTime())) ?? 0 }
  })
}

export function levelAccuracy(attempts: Attempt[], mode: Mode, level: number, recent = 40) {
  const xs = attempts.filter((a) => a.mode === mode && a.level === level).slice(-recent)
  return xs.length === 0 ? null : { n: xs.length, rate: xs.filter((a) => a.a === a.g).length / xs.length }
}

const inEar = (ear: Ear) => (a: Attempt) => earOf(a.mode) === ear

export function itemAccuracy(attempts: Attempt[], ear: Ear, item: Item, recent = 30) {
  const xs = attempts.filter((a) => inEar(ear)(a) && a.a === item).slice(-recent)
  return xs.length === 0 ? null : { n: xs.length, rate: xs.filter((a) => a.a === a.g).length / xs.length }
}

/** 直近の回答から、取り違えの多い組を多い順に。1回だけのものは偶然なので出さない */
export function confusions(attempts: Attempt[], ear: Ear, recent = 300) {
  const count = new Map<string, { a: Item; g: Item; n: number }>()
  for (const x of attempts.filter(inEar(ear)).slice(-recent)) {
    if (x.a === x.g) continue
    const k = `${x.a}>${x.g}`
    const c = count.get(k) ?? { a: x.a, g: x.g, n: 0 }
    c.n++
    count.set(k, c)
  }
  return [...count.values()].filter((c) => c.n >= 2).sort((p, q) => q.n - p.n)
}

/** 20回答以上で正答率8割なら卒業とみなす */
export const isCleared = (attempts: Attempt[], mode: Mode, level: number) => {
  if (level === CUSTOM) return false
  const acc = levelAccuracy(attempts, mode, level)
  return acc !== null && acc.n >= 20 && acc.rate >= 0.8
}

/** 道のりのうち、まだ卒業していないもの */
export const remaining = (attempts: Attempt[]) => PATH.filter((p) => !isCleared(attempts, p.mode, p.level))

/** おまかせ。道のりの先頭2つのうち、今日の回答が少ないほう。全部終わったら最後の流し */
export function recommend(attempts: Attempt[], now = Date.now()): { mode: Mode; level: number } {
  const today = attempts.filter((a) => dayKey(a.t) === dayKey(now))
  const done = (p: { mode: Mode; level: number }) =>
    today.filter((a) => a.mode === p.mode && a.level === p.level).length
  const [first, second] = remaining(attempts)
  if (!first) return PATH[PATH.length - 1]
  return second && done(second) < done(first) ? second : first
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]

/** 正解したときの、答えるまでの時間の中央値（秒）。前半は最初の30問、いまは直近の30問 */
export function speed(attempts: Attempt[], ear: Ear) {
  const ms = attempts.filter((a) => inEar(ear)(a) && a.a === a.g && a.ms !== undefined).map((a) => a.ms!)
  if (ms.length < 5) return null
  return { now: median(ms.slice(-30)) / 1000, before: ms.length >= 60 ? median(ms.slice(0, 30)) / 1000 : null }
}
