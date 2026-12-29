import { describe, expect, it } from 'vitest'
import {
  type ChordId, CHORDS, DEGREES, KEYS, SEMIS,
  chordName, chordPcs, chordText, commonTones, noteName, resolvePath, swapText, tonicMidi, voiceAll,
} from '../lib/theory'

const key = (k: string) => KEYS.indexOf(k as (typeof KEYS)[number])

describe('音名', () => {
  it('調号どおりに書く', () => {
    expect(DEGREES.map((d) => noteName(key('E♭'), d))).toEqual(['E♭', 'F', 'G', 'A♭', 'B♭', 'C', 'D'])
    expect(DEGREES.map((d) => noteName(key('F♯'), d))).toEqual(['F♯', 'G♯', 'A♯', 'B', 'C♯', 'D♯', 'E♯'])
    expect(DEGREES.map((d) => noteName(key('D♭'), d))).toEqual(['D♭', 'E♭', 'F', 'G♭', 'A♭', 'B♭', 'C'])
  })
  it('どのキーでも7文字を1回ずつ使う', () => {
    KEYS.forEach((_, k) => expect(new Set(DEGREES.map((d) => noteName(k, d)[0])).size).toBe(7))
  })
})

describe('コード', () => {
  it('キーに合わせて名前が変わる', () => {
    const p: ChordId[] = ['4', '5', '3m', '6m']
    expect(p.map((c) => chordName(key('C'), c))).toEqual(['F', 'G', 'Em', 'Am'])
    expect(p.map((c) => chordName(key('A'), c))).toEqual(['D', 'E', 'C♯m', 'F♯m'])
    expect(chordName(key('C'), '7dim', true)).toBe('Bm7♭5')
  })
  it('5の7thは57と読めない形で書く', () => {
    expect(chordText('5', true)).toBe('5(7)')
    expect(chordText('1', true)).toBe('1△7')
  })
  it('借りてきたコード以外は、7thも含めてキーの音だけでできている', () => {
    const scale = Object.values(SEMIS)
    for (const c of Object.values(CHORDS)) {
      expect(chordPcs(0, c.id, c.fn !== 'X').every((p) => scale.includes(p))).toBe(c.fn !== 'X')
    }
  })
  it('共通音', () => {
    expect(commonTones('4', '2m')).toBe(2)
    expect(commonTones('1', '6m')).toBe(2)
    expect(commonTones('4', '5')).toBe(0)
  })
})

describe('鳴らす音', () => {
  it('全キー・全コードで、低音が根音、上の音がコードと一致し、音域に収まる', () => {
    const ids = Object.keys(CHORDS) as ChordId[]
    for (let k = 0; k < 12; k++) {
      for (const seventh of [false, true]) {
        voiceAll(k, ids, seventh).forEach((v, i) => {
          const pcs = chordPcs(k, ids[i], seventh)
          expect(v.bass % 12).toBe(pcs[0])
          expect(v.bass).toBeGreaterThanOrEqual(43)
          expect(new Set(v.upper.map((n) => n % 12))).toEqual(new Set(pcs))
          expect(Math.min(...v.upper)).toBeGreaterThan(v.bass)
          expect(Math.max(...v.upper)).toBeLessThanOrEqual(80)
        })
      }
    }
  })
  it('単音の1はキーと一致する', () => {
    for (let k = 0; k < 12; k++) expect(tonicMidi(k) % 12).toBe(k)
  })
  it('答え合わせは必ず1に着く', () => {
    expect(resolvePath(3)).toEqual([4, 2, 0])
    expect(resolvePath(7)).toEqual([11, 12])
    expect(DEGREES.every((d) => resolvePath(d).at(-1)! % 12 === 0)).toBe(true)
  })
})

describe('入れ替えの説明', () => {
  it('共通音と役割の変化を言う', () => {
    expect(swapText('1', '6m')).toBe('1と6mは3音のうち2音が同じ。役割は同じ「落ち着く」なので、話の流れは変わらない。')
    expect(swapText('5', '4')).toBe('役割が「1に帰りたい」から「動きだす」に変わった。')
    expect(swapText('4', '4m')).toBe('土台の音は同じで、暗くなった。キーの外の音が入って、景色が変わる。')
    expect(swapText('3', '3m')).toBe('土台の音は同じで、暗くなった。キーの中の音だけに戻り、役割は「落ち着く」になった。')
  })
})
