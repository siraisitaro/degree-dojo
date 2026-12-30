import { describe, expect, it } from 'vitest'
import { type Attempt, CUSTOM, EXPERIMENTS, LEVELS, PATH, PROGRESSIONS, customLevel, keyCandidates, nextItem, nextKey, nextKeyProgression, nextProgression, weightOf } from '../lib/quiz'
import { newBand, bandPhrase } from '../lib/audio'
import { SEMIS, chordPcs, type ChordId } from '../lib/theory'
import { confusions, isCleared, itemAccuracy, lastDays, levelAccuracy, recommend, remaining, speed } from '../lib/stats'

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
  it('進行はレベルの範囲内の4つで、1回10問の中で重複しない', () => {
    for (const lv of [...LEVELS.prog, ...LEVELS.flow]) {
      for (let r = 0; r < 60; r++) {
        const used: string[][] = []
        for (let i = 0; i < 10; i++) used.push(nextProgression(lv, [], used))
        expect(used.every((p) => p.length === 4 && p.every((c) => lv.pool.includes(c)))).toBe(true)
        expect(new Set(used.map(String)).size).toBe(10)
      }
    }
  })
  it('番号を3つに絞って何百問続けても、出し尽くして止まらない', () => {
    const lv = customLevel('prog', ['1', '6m', '3m'], false)!
    const used: string[][] = []
    for (let i = 0; i < 600; i++) used.push(nextProgression(lv, [], used))
    expect(used.some((p, i) => used.slice(Math.max(0, i - 12), i).some((u) => `${u}` === `${p}`))).toBe(false)
    const long: string[][] = []
    for (let i = 0; i < 600; i++) long.push(nextProgression(LEVELS.prog[0], [], long))
    expect(long).toHaveLength(600)
  })
  it('自分で選んだ番号だけが出る。足りない・知らない番号では始めない', () => {
    const lv = customLevel('chord', ['6m', '1', 'x'], true)!
    expect(lv).toMatchObject({ pool: ['1', '6m'], seventh: true })
    const recent: string[] = []
    for (let i = 0; i < 300; i++) recent.push(nextItem('chord', lv, [], recent))
    expect(new Set(recent)).toEqual(new Set(['1', '6m']))
    expect(customLevel('chord', ['1'], false)).toBeNull()
    expect(customLevel('prog', ['1', '6m'], false)).toBeNull()
    expect(customLevel('key', ['1', '4', '5'], false)).toBeNull()
  })
  it('キーは選んだものだけ。2つ以上なら続けて同じにならない', () => {
    let prev: number | null = null
    for (let i = 0; i < 200; i++) {
      const k = nextKey([2, 7, 9], prev)
      expect([2, 7, 9]).toContain(k)
      expect(k).not.toBe(prev)
      prev = k
    }
    expect(nextKey([7], 7)).toBe(7)
  })
  it('実験は、ちょうど1つだけ違う', () => {
    for (const e of EXPERIMENTS) expect(e.before.filter((c, i) => c !== e.after[i])).toHaveLength(1)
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

describe('1探し', () => {
  it('どのキーの進行か一つに決まり、6mで始まりも終わりもしない', () => {
    const scale = Object.values(SEMIS)
    for (const level of [0, 1]) {
      let used: string[][] = []
      for (let i = 0; i < 300; i++) {
        const p = nextKeyProgression(level, used)
        const pcs = p.flatMap((c) => chordPcs(0, c as ChordId))
        const keys = Array.from({ length: 12 }, (_, k) => k).filter((k) => pcs.every((x) => scale.includes((x - k + 12) % 12)))
        expect(keys).toEqual([0])
        expect(p).toContain('1')
        expect([p[0], p[3]]).not.toContain('6m')
        if (level === 0) expect(p[3]).toBe('1')
        expect(used.map(String)).not.toContain(String(p))
        used = [...used, p].slice(-5)
      }
    }
  })
  it('候補に1が必ず1つ、重複なし', () => {
    for (let i = 0; i < 100; i++) {
      const a = keyCandidates(0)
      const b = keyCandidates(1)
      expect([a.length, new Set(a).size, a.filter((x) => x === 1).length]).toEqual([3, 3, 1])
      expect([b.length, new Set(b).size, b.filter((x) => x === 1).length]).toEqual([5, 5, 1])
    }
  })
  it('1探しの成績はコードの成績に混ざらない', () => {
    const log = many(5, at('1', '5', { mode: 'key' }))
    expect(itemAccuracy(log, 'chord', '1')).toBeNull()
    expect(weightOf('1', 'chord', log)).toBe(weightOf('1', 'chord', []))
  })
})

describe('流しの伴奏', () => {
  it('どの弾き方でも、各小節の音はそのコードの音だけ。最低音は根音', () => {
    const ids: ChordId[] = ['4', '3', '6m', '5m']
    for (const style of ['block', 'arp', 'strum'] as const) {
      const p = bandPhrase(5, ids, true, 120, { ...newBand(), style }, true)
      expect(p.steps).toEqual([0, 2, 4, 6, 8, 10, 12, 14])
      p.steps.forEach((t, bar) => {
        const pcs = chordPcs(5, ids[bar % 4], true)
        const ns = p.notes.filter((n) => n.at >= t && n.at < t + 2 && (!n.inst || n.inst === 'lead')).map((n) => n.midi)
        expect(new Set(ns.map((n) => n % 12))).toEqual(new Set(pcs))
        expect(Math.min(...ns) % 12).toBe(pcs[0])
      })
    }
  })
})

describe('おまかせ', () => {
  const now = new Date(2026, 0, 3, 9).getTime()
  const clear = (mode: Attempt['mode'], level: number, t = 0) => many(20, at('1', '1', { mode, level, t }))
  it('道のりの先頭から。今日やったら隣のものと交互', () => {
    expect(recommend([], now)).toEqual({ mode: 'note', level: 0 })
    expect(recommend(many(10, at('1', '5', { mode: 'note', t: now })), now)).toEqual({ mode: 'chord', level: 0 })
  })
  it('卒業は20回答以上かつ8割以上', () => {
    expect(isCleared(many(19, at('1', '1')), 'chord', 0)).toBe(false)
    expect(isCleared(many(40, at('1', '1', { level: CUSTOM })), 'chord', CUSTOM)).toBe(false)
    expect(isCleared([...many(16, at('1', '1')), ...many(4, at('1', '4'))], 'chord', 0)).toBe(true)
    expect(isCleared([...many(15, at('1', '1')), ...many(5, at('1', '4'))], 'chord', 0)).toBe(false)
  })
  it('順に卒業すると最後まで進める', () => {
    let log: Attempt[] = []
    for (const step of PATH) {
      expect(recommend(log, now)).toEqual(step)
      log = [...log, ...clear(step.mode, step.level)]
    }
    expect(remaining(log)).toEqual([])
    expect(recommend(log, now)).toEqual({ mode: 'flow', level: 3 })
  })
  it('道のりのレベルはすべて実在する', () => {
    expect(PATH.every((p) => LEVELS[p.mode][p.level])).toBe(true)
  })
  it('速さは正解だけの中央値', () => {
    expect(speed(many(4, at('1', '1', { ms: 900 })), 'chord')).toBeNull()
    expect(speed([...many(5, at('1', '1', { ms: 900 })), ...many(9, at('1', '4', { ms: 100 }))], 'chord')).toEqual({ now: 0.9, before: null })
    expect(speed([...many(30, at('1', '1', { ms: 3000 })), ...many(30, at('1', '1', { ms: 800 }))], 'chord')).toEqual({ now: 0.8, before: 3 })
  })
})
