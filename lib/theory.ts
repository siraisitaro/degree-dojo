// 音楽理論の土台。ディグリーはすべてアラビア数字で、マイナー曲も平行長調で数える。

/** T=落ち着く / S=ひらく / D=戻りたい / X=キーの外から借りてきた */
export type Fn = 'T' | 'S' | 'D' | 'X'

export const FN_LABEL: Record<Fn, string> = {
  T: '落ち着く',
  S: '動きだす',
  D: '1に帰りたい',
  X: 'キーの外から',
}

export type Degree = 1 | 2 | 3 | 4 | 5 | 6 | 7

export const DEGREES: Degree[] = [1, 2, 3, 4, 5, 6, 7]
/** 1 から数えた半音の数 */
export const SEMIS: Record<Degree, number> = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 }

export type ChordId = '1' | '2m' | '3m' | '4' | '5' | '6m' | '7dim' | '2' | '3' | '4m' | '5m'

export interface ChordDef {
  id: ChordId
  degree: Degree
  fn: Fn
  /** 数字に添える記号 */
  suffix: string
  intervals: number[]
  seventhSuffix: string
  seventh: number
}

const MAJ = [0, 4, 7]
const MIN = [0, 3, 7]
const DIM = [0, 3, 6]

export const CHORDS: Record<ChordId, ChordDef> = {
  '1': { id: '1', degree: 1, fn: 'T', suffix: '', intervals: MAJ, seventhSuffix: '△7', seventh: 11 },
  '2m': { id: '2m', degree: 2, fn: 'S', suffix: 'm', intervals: MIN, seventhSuffix: 'm7', seventh: 10 },
  '3m': { id: '3m', degree: 3, fn: 'T', suffix: 'm', intervals: MIN, seventhSuffix: 'm7', seventh: 10 },
  '4': { id: '4', degree: 4, fn: 'S', suffix: '', intervals: MAJ, seventhSuffix: '△7', seventh: 11 },
  '5': { id: '5', degree: 5, fn: 'D', suffix: '', intervals: MAJ, seventhSuffix: '7', seventh: 10 },
  '6m': { id: '6m', degree: 6, fn: 'T', suffix: 'm', intervals: MIN, seventhSuffix: 'm7', seventh: 10 },
  '7dim': { id: '7dim', degree: 7, fn: 'D', suffix: 'dim', intervals: DIM, seventhSuffix: 'm7♭5', seventh: 10 },
  '2': { id: '2', degree: 2, fn: 'X', suffix: '', intervals: MAJ, seventhSuffix: '7', seventh: 10 },
  '3': { id: '3', degree: 3, fn: 'X', suffix: '', intervals: MAJ, seventhSuffix: '7', seventh: 10 },
  '4m': { id: '4m', degree: 4, fn: 'X', suffix: 'm', intervals: MIN, seventhSuffix: 'm7', seventh: 10 },
  '5m': { id: '5m', degree: 5, fn: 'X', suffix: 'm', intervals: MIN, seventhSuffix: 'm7', seventh: 10 },
}

export const DIATONIC: ChordId[] = ['1', '2m', '3m', '4', '5', '6m', '7dim']
export const BORROWED: ChordId[] = ['2', '3', '4m', '5m']

export const suffixOf = (id: ChordId, seventh = false) =>
  seventh ? CHORDS[id].seventhSuffix : CHORDS[id].suffix

/** 「57」と読み違えないよう、文章中では 5(7) と書く */
export const chordText = (id: ChordId, seventh = false) => {
  const { degree } = CHORDS[id]
  const s = suffixOf(id, seventh)
  return s === '7' ? `${degree}(7)` : `${degree}${s}`
}

export const KEYS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11]

/** キーの中での音名。文字は必ず度数どおりに進める（F♯ の 7 は F ではなく E♯） */
export function noteName(key: number, degree: Degree): string {
  const start = LETTERS.indexOf(KEYS[key][0])
  const i = (start + degree - 1) % 7
  const pc = (key + SEMIS[degree]) % 12
  const diff = ((pc - LETTER_PC[i] + 18) % 12) - 6
  return LETTERS[i] + (diff > 0 ? '♯'.repeat(diff) : '♭'.repeat(-diff))
}

export const chordName = (key: number, id: ChordId, seventh = false) =>
  noteName(key, CHORDS[id].degree) + suffixOf(id, seventh)

export function chordPcs(key: number, id: ChordId, seventh = false): number[] {
  const c = CHORDS[id]
  const root = key + SEMIS[c.degree]
  const tones = seventh ? [...c.intervals, c.seventh] : c.intervals
  return tones.map((t) => (root + t) % 12)
}

/** 2つのコードが共有する音の数。多いほど聴き間違えやすい */
export const commonTones = (a: ChordId, b: ChordId) => {
  const pb = chordPcs(0, b)
  return chordPcs(0, a).filter((p) => pb.includes(p)).length
}

/** 進行の中の1つを a から b に替えたとき、何が変わるか */
export function swapText(a: ChordId, b: ChordId): string {
  const [x, y] = [CHORDS[a], CHORDS[b]]
  const near =
    x.degree === y.degree
      ? `土台の音は同じで、${y.intervals === MAJ ? '明るく' : '暗く'}なった。`
      : commonTones(a, b) >= 2
        ? `${a}と${b}は3音のうち2音が同じ。`
        : ''
  const role =
    y.fn === 'X'
      ? 'キーの外の音が入って、景色が変わる。'
      : x.fn === y.fn
        ? `役割は同じ「${FN_LABEL[y.fn]}」なので、話の流れは変わらない。`
        : x.fn === 'X'
          ? `キーの中の音だけに戻り、役割は「${FN_LABEL[y.fn]}」になった。`
          : `役割が「${FN_LABEL[x.fn]}」から「${FN_LABEL[y.fn]}」に変わった。`
  return near + role
}

export interface Voicing {
  bass: number
  upper: number[]
}

const BASS_LOW = 43 // G2。スマホのスピーカーでも倍音で聴き取れる下限あたり
const UPPER_CENTER = 65

/** 前のコードからの動きが最小になる転回形を選ぶ */
export function voice(key: number, id: ChordId, seventh = false, prev?: Voicing): Voicing {
  const pcs = chordPcs(key, id, seventh)
  const bass = BASS_LOW + ((pcs[0] - (BASS_LOW % 12) + 12) % 12)
  const candidates: number[][] = []
  for (let low = 56; low <= 68; low++) {
    if (!pcs.includes(low % 12)) continue
    const notes = [low]
    for (let n = low + 1; notes.length < pcs.length; n++) if (pcs.includes(n % 12)) notes.push(n)
    candidates.push(notes)
  }
  const mean = (ns: number[]) => ns.reduce((a, b) => a + b, 0) / ns.length
  const target = prev ? mean(prev.upper) : UPPER_CENTER
  // 前のコードに寄せつつ、中央から離れすぎないようにする
  const cost = (ns: number[]) => Math.abs(mean(ns) - target) + 0.35 * Math.abs(mean(ns) - UPPER_CENTER)
  candidates.sort((a, b) => cost(a) - cost(b))
  return { bass, upper: candidates[0] }
}

export function voiceAll(key: number, ids: ChordId[], seventh = false, prev?: Voicing): Voicing[] {
  const out: Voicing[] = []
  for (const id of ids) out.push(voice(key, id, seventh, out[out.length - 1] ?? prev))
  return out
}

/** 単音クイズの「1」の高さ。A3〜A♭4 に収める */
export const tonicMidi = (key: number) => 57 + ((key - 9 + 12) % 12)

/** 答え合わせで鳴らす、その音が「1」に帰るまでの道のり（tonicMidi からの半音） */
export function resolvePath(degree: Degree): number[] {
  if (degree <= 4) {
    return DEGREES.filter((d) => d <= degree)
      .reverse()
      .map((d) => SEMIS[d])
  }
  return [...DEGREES.filter((d) => d >= degree).map((d) => SEMIS[d]), 12]
}
