import { type Attempt, type Item, type Mode, LEVELS } from './quiz'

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

export type Ear = 'note' | 'chord'
const inEar = (ear: Ear) => (a: Attempt) => (ear === 'note') === (a.mode === 'note')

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
  const acc = levelAccuracy(attempts, mode, level)
  return acc !== null && acc.n >= 20 && acc.rate >= 0.8
}

/** その種類で、まだ卒業していない最初のレベル */
export function nextLevel(attempts: Attempt[], mode: Mode): number {
  const i = LEVELS[mode].findIndex((_, lv) => !isCleared(attempts, mode, lv))
  return i === -1 ? LEVELS[mode].length - 1 : i
}

/** おまかせ。今日いちばん手薄な種類を選ぶ。進行はコード Lv.2 を卒業してから混ぜる */
export function recommend(attempts: Attempt[], now = Date.now()): { mode: Mode; level: number } {
  const modes: Mode[] = isCleared(attempts, 'chord', 1) ? ['chord', 'note', 'prog'] : ['chord', 'note']
  const today = attempts.filter((a) => dayKey(a.t) === dayKey(now))
  const questions = (m: Mode) => today.filter((a) => a.mode === m).length / (m === 'prog' ? 4 : 1)
  const mode = modes.reduce((best, m) => (questions(m) < questions(best) ? m : best))
  return { mode, level: nextLevel(attempts, mode) }
}
