import { describe, expect, it } from 'vitest'
import { type Attempt, LEVELS, PROGRESSIONS, nextItem, nextProgression, weightOf } from '../lib/quiz'
import { confusions, isCleared, itemAccuracy, lastDays, levelAccuracy, recommend } from '../lib/stats'

const at = (a: string, g: string, over: Partial<Attempt> = {}): Attempt => ({ t: 0, mode: 'chord', level: 0, a, g, ...over })
const many = (n: number, x: Attempt) => Array.from({ length: n }, () => x)

describe('出題', () => {
  it('苦手なものほど多く出る', () => {
    const log = [...many(20, at('4', '2m')), ...many(20, at('1', '1'))]
    expect(weightOf('4', 'chord', log)).toBeGreaterThan(weightOf('5', 'chord', log))
    expect(weightOf('5', 'chord', log)).toBeGreaterThan(weightOf('1', 'chord', log))
    let four = 0
    let one = 0
    for (let i = 0; i < 3000; i++) {
      const x = nextItem('chord', LEVELS.chord[0], log, [])
      if (x === '4') four++
      if (x === '1') one++
    }
    expect(four).toBeGreaterThan(one * 2)
    expect(one).toBeGreaterThan(0)
  })
  it('単音とコードの成績は混ぜない', () => {
    expect(weightOf('4', 'note', many(9, at('4', '1')))).toBe(weightOf('4', 'note', []))
  })
  it('同じ答えは3回続かない', () => {
    const recent: string[] = []
    for (let i = 0; i < 2000; i++) recent.push(nextItem('chord', LEVELS.chord[0], [], recent))
    expect(recent.some((x, i) => i > 1 && x === recent[i - 1] && x === recent[i - 2])).toBe(false)
  })
  it('進行はレベルの範囲内の4つで、直前と同じものは出ない', () => {
    for (const lv of LEVELS.prog) {
      let prev: string[] | null = null
      for (let i = 0; i < 500; i++) {
        const p: string[] = nextProgression(lv, [], prev)
        expect(p).toHaveLength(4)
        expect(p.every((c) => lv.pool.includes(c))).toBe(true)
        expect(p.join()).not.toBe(prev?.join())
        prev = p
      }
    }
  })
  it('定番進行に重複がない', () => {
    expect(new Set(PROGRESSIONS.map((p) => p.chords.join())).size).toBe(PROGRESSIONS.length)
  })
})

describe('成績', () => {
  it('正答率と混同', () => {
    const log = [...many(3, at('4', '2m')), at('4', '4'), at('5', '1')]
    expect(itemAccuracy(log, 'chord', '4')).toEqual({ n: 4, rate: 0.25 })
    expect(itemAccuracy(log, 'note', '4')).toBeNull()
    expect(levelAccuracy(log, 'chord', 0)).toEqual({ n: 5, rate: 0.2 })
    expect(confusions(log, 'chord')).toEqual([{ a: '4', g: '2m', n: 3 }])
  })
  it('日ごとの数は端末の日付で数える', () => {
    const now = new Date(2026, 0, 3, 9).getTime()
    const log = [at('1', '1', { t: new Date(2026, 0, 1, 23, 59).getTime() }), at('1', '1', { t: now })]
    expect(lastDays(log, 3, now).map((d) => d.count)).toEqual([1, 0, 1])
  })
})

describe('おまかせ', () => {
  const now = new Date(2026, 0, 3, 9).getTime()
  const clear = (mode: Attempt['mode'], level: number, t = 0) => many(20, at('1', '1', { mode, level, t }))
  it('はじめてはコード Lv.1、コードをやった日は単音へ回る', () => {
    expect(recommend([], now)).toEqual({ mode: 'chord', level: 0 })
    expect(recommend(many(10, at('1', '1', { t: now })), now)).toEqual({ mode: 'note', level: 0 })
  })
  it('卒業は20回答以上かつ8割以上', () => {
    expect(isCleared(many(19, at('1', '1')), 'chord', 0)).toBe(false)
    expect(isCleared([...many(16, at('1', '1')), ...many(4, at('1', '4'))], 'chord', 0)).toBe(true)
    expect(isCleared([...many(15, at('1', '1')), ...many(5, at('1', '4'))], 'chord', 0)).toBe(false)
  })
  it('卒業したら次のレベルへ。進行はコード Lv.2 のあとから出る', () => {
    expect(recommend(clear('chord', 0), now)).toEqual({ mode: 'chord', level: 1 })
    const today = [...many(10, at('1', '4', { t: now, level: 2 })), ...many(10, at('1', '4', { t: now, mode: 'note' }))]
    expect(recommend(today, now).mode).not.toBe('prog')
    expect(recommend([...clear('chord', 0), ...clear('chord', 1), ...today], now)).toEqual({ mode: 'prog', level: 0 })
  })
})
