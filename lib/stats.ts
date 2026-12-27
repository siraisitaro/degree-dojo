import type { Attempt, Item, Mode } from './quiz'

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
