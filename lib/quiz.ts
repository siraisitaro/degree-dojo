import { type ChordId, type Degree, BORROWED, CHORDS, DEGREES, DIATONIC, chordPcs, chordText } from './theory'

/** key=キーを教わらずに1を探す / flow=止まらない演奏に番号をつける */
export type Mode = 'note' | 'chord' | 'prog' | 'key' | 'flow'
export const MODES: Mode[] = ['note', 'chord', 'prog', 'key', 'flow']
export type Item = string // 単音は '1'〜'7'、コードは ChordId

export interface Level {
  pool: Item[]
  title: string
  seventh?: boolean
  /** 単音を上下のオクターブにも散らす */
  wide?: boolean
  /** 流しの速さ */
  bpm?: number
  /** 流しで、コードの上にメロディを重ねる */
  lead?: boolean
}

export const MODE_LABEL: Record<Mode, string> = { note: '単音', chord: 'コード', prog: '進行', key: '1探し', flow: '流し' }

/** 1回の問題数。0 は、やめるまで続ける */
export const COUNTS = [5, 10, 20, 50, 0]

const SIX: ChordId[] = ['1', '2m', '3m', '4', '5', '6m']

export const LEVELS: Record<Mode, Level[]> = {
  note: [
    { pool: ['1', '3', '5'], title: '骨組みの3音' },
    { pool: ['1', '2', '3', '4', '5'], title: '下から5つ' },
    { pool: ['1', '2', '3', '4', '5', '6', '7'], title: '7つ全部' },
    { pool: ['1', '2', '3', '4', '5', '6', '7'], title: '高さもバラバラ', wide: true },
  ],
  chord: [
    { pool: ['1', '4', '5'], title: '3つの基本' },
    { pool: ['1', '4', '5', '6m'], title: '6mが加わる' },
    { pool: SIX, title: '主要6コード' },
    { pool: [...SIX, '7dim'], title: '7つ全部' },
    { pool: SIX, title: '7thの響き', seventh: true },
    { pool: [...SIX, '2', '3', '4m', '5m'], title: '借りてきたコード入り' },
  ],
  prog: [
    { pool: ['1', '4', '5', '6m'], title: '4つで組む' },
    { pool: SIX, title: '主要6コード' },
    { pool: SIX, title: '7thの響き', seventh: true },
    { pool: [...SIX, '2', '3', '4m', '5m'], title: '借りてきたコード入り' },
  ],
  key: [
    { pool: ['1', '4', '5', '6m'], title: '最後に1へ帰る' },
    { pool: SIX, title: '1の場所はバラバラ' },
  ],
  flow: [
    { pool: ['1', '4', '5', '6m'], title: '4つで、ゆっくり', bpm: 84 },
    { pool: SIX, title: '主要6コード', bpm: 92 },
    { pool: SIX, title: 'メロディと7thつき', bpm: 100, seventh: true, lead: true },
    { pool: [...SIX, '2', '3', '4m', '5m'], title: '借りてきたコード入り', bpm: 100, lead: true },
  ],
}

/** 出る番号を自分で選んだときのレベル番号。卒業や道のりには数えない */
export const CUSTOM = -1
export const levelName = (mode: Mode, level: number) =>
  level === CUSTOM ? `${MODE_LABEL[mode]} 自分で選ぶ` : `${MODE_LABEL[mode]} Lv.${level + 1}`

/** 自分で選べる番号。1探しは、1が一つに決まる組み合わせが限られるので選べない */
export const choices = (mode: Mode): Item[] =>
  mode === 'key' ? [] : mode === 'note' ? DEGREES.map(String) : [...DIATONIC, ...BORROWED]
/** 進行は、2つだけだと交互に並ぶしかなく問題にならない */
export const minChoices = (mode: Mode) => (mode === 'prog' || mode === 'flow' ? 3 : 2)

export function customLevel(mode: Mode, items: Item[], extra: boolean): Level | null {
  const pool = choices(mode).filter((i) => items.includes(i))
  if (pool.length < minChoices(mode)) return null
  return {
    pool,
    title: pool.map((i) => itemText(mode, i, mode !== 'note' && extra)).join(' '),
    ...(mode === 'note' ? { wide: extra } : { seventh: extra }),
    ...(mode === 'flow' && { bpm: 92 }),
  }
}

/**
 * 「曲を聴くと数字が浮かぶ」までの道のり。
 * コードを増やす前に、少ないコードのまま流しまで一度通す。
 */
export const PATH: { mode: Mode; level: number }[] = (
  [
    ['note', 0], ['chord', 0], ['note', 1], ['chord', 1], ['prog', 0], ['key', 0], ['flow', 0],
    ['note', 2], ['chord', 2], ['prog', 1], ['key', 1], ['flow', 1],
    ['chord', 4], ['prog', 2], ['flow', 2],
    ['chord', 5], ['prog', 3], ['flow', 3],
  ] as [Mode, number][]
).map(([mode, level]) => ({ mode, level }))

export const itemText = (mode: Mode, item: Item, seventh = false) =>
  mode === 'note' ? item : chordText(item as ChordId, seventh)

export const itemDegree = (mode: Mode, item: Item): Degree =>
  mode === 'note' ? (Number(item) as Degree) : CHORDS[item as ChordId].degree

export interface Progression {
  name: string
  chords: ChordId[]
  note: string
  /** 7th をつけると雰囲気が出るもの */
  seventh?: boolean
}

export const PROGRESSIONS: Progression[] = [
  { name: '王道進行', chords: ['4', '5', '3m', '6m'], note: '1に帰りそうで帰らず、6mに落ちる。J-POPの切なさの定番。' },
  { name: '小室進行', chords: ['6m', '4', '5', '1'], note: '6mの暗さから始まって、1の明るさに抜ける。' },
  { name: 'ポップパンク進行', chords: ['1', '5', '6m', '4'], note: '洋楽ヒットの定番。どこから始めても回り続ける。' },
  { name: '6415進行', chords: ['6m', '4', '1', '5'], note: '1564を途中から始めた形。同じ4つでも暗く聴こえる。' },
  { name: '循環コード', chords: ['1', '6m', '2m', '5'], note: '5から1へ戻って何周でもできる。セッションの基本。' },
  { name: '50年代進行', chords: ['1', '6m', '4', '5'], note: '循環コードの2mを4に替えた形。オールディーズの響き。' },
  { name: 'カノン進行（前半）', chords: ['1', '5', '6m', '3m'], note: 'このあと 4→1→4→5 と続く。ベースが階段状に下がる。' },
  { name: 'カノン進行（後半）', chords: ['4', '1', '4', '5'], note: '前半とつなげて8コードで1周。' },
  { name: '丸サ進行', chords: ['4', '3', '6m', '5m'], seventh: true, note: 'このあと1(7)を通って4へ戻る。3と5mが借りてきたコード。' },
  { name: 'サブドミナントマイナー', chords: ['4', '4m', '3m', '6m'], note: '4が4mに曇る瞬間が聴きどころ。' },
  { name: 'アンダルシア進行', chords: ['6m', '5', '4', '3'], note: 'スペイン風。最後の3は、6mへ強く戻りたがる。' },
]

/** 1つだけ入れ替えて違いを聴く実験 */
export const EXPERIMENTS: { title: string; before: ChordId[]; after: ChordId[]; note: string }[] = [
  { title: '帰ると見せて、はぐらかす', before: ['1', '4', '5', '1'], after: ['1', '4', '5', '6m'], note: '最後の1を6mに。終わるはずが、終わらない。' },
  { title: '帰る直前に曇らせる', before: ['1', '5', '4', '1'], after: ['1', '5', '4m', '1'], note: '4を4mに。たった1音、半音下がるだけ。' },
  { title: '切なさを強める', before: ['4', '5', '3m', '6m'], after: ['4', '5', '3', '6m'], note: '3mを3に。6mへ引っぱる力が強くなる。' },
]

export const findProgression = (chords: Item[]) =>
  PROGRESSIONS.find((p) => p.chords.join() === chords.join())

// ---- 出題 ----

export interface Attempt {
  /** 時刻 (ms) */
  t: number
  mode: Mode
  level: number
  /** 正解 */
  a: Item
  /** 自分の答え */
  g: Item
  /** 問題が鳴ってから答えるまで (ms)。単音とコードだけ */
  ms?: number
}

type Rand = () => number

/** 成績を混ぜてよい範囲。1探しの答えは番号の聴き分けではないので分ける */
export type Ear = 'note' | 'chord' | 'key'
export const earOf = (mode: Mode): Ear => (mode === 'note' || mode === 'key' ? mode : 'chord')

/** 直近の正答率が低いものほど重くする。未出題のものは中くらい */
export function weightOf(item: Item, mode: Mode, attempts: Attempt[]): number {
  let n = 0
  let ok = 0
  for (let i = attempts.length - 1; i >= 0 && n < 20; i--) {
    const x = attempts[i]
    if (x.a !== item || earOf(mode) !== earOf(x.mode)) continue
    n++
    if (x.g === x.a) ok++
  }
  const accuracy = (ok + 1) / (n + 2)
  return 0.35 + (1 - accuracy) * 2
}

function pick<T>(items: T[], weights: number[], rand: Rand): T {
  let r = rand() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]
    if (r < 0) return items[i]
  }
  return items[items.length - 1]
}

/** 同じ答えが3回続くと推測できてしまうので、直前2回と同じものは避ける */
export function nextItem(mode: Mode, level: Level, attempts: Attempt[], recent: Item[], rand: Rand = Math.random): Item {
  const last = recent.slice(-2)
  const banned = last.length === 2 && last[0] === last[1] ? last[0] : null
  const pool = level.pool.filter((i) => i !== banned)
  return pick(pool, pool.map((i) => weightOf(i, mode, attempts)), rand)
}

/** 選んだキーの中から、直前と違うものを。1つだけならずっと同じ */
export function nextKey(keys: number[], prev: number | null, rand: Rand = Math.random): number {
  const others = keys.filter((k) => k !== prev)
  const from = others.length > 0 ? others : keys
  return from[Math.floor(rand() * from.length)]
}

/**
 * 最近出した進行（used の後ろのほう）は出さない。覚えた答えで正解できてしまうのを防ぐ。
 * 番号が少ないと作れる進行も少ないので、避けるのは全体の半分まで。
 */
export function nextProgression(level: Level, attempts: Attempt[], used: Item[][], rand: Rand = Math.random): Item[] {
  const n = level.pool.length
  const avoid = Math.min(50, Math.floor((n * (n - 1) ** 3) / 2))
  const last = used.slice(-avoid).map((u) => u.join())
  const same = (a: Item[]) => last.includes(a.join())
  const known = PROGRESSIONS.map((p) => p.chords as Item[]).filter(
    (c) => c.every((x) => level.pool.includes(x)) && !same(c),
  )
  if (known.length > 0 && rand() < 0.5) return known[Math.floor(rand() * known.length)]
  for (;;) {
    const out: Item[] = []
    while (out.length < 4) {
      const pool = level.pool.filter((i) => i !== out[out.length - 1])
      out.push(pick(pool, pool.map((i) => weightOf(i, 'prog', attempts)), rand))
    }
    if (!same(out)) return out
  }
}

/**
 * 1探しの進行。どの音が1か理屈でも一つに決まるものだけ出す。
 * - 4度と7度の音が両方あれば、キーは一つに絞れる
 * - 6m で始まる・終わると、6m を家と感じても間違いとは言えない
 */
export function nextKeyProgression(level: number, used: Item[][], rand: Rand = Math.random): Item[] {
  for (;;) {
    const p = nextProgression(LEVELS.key[level], [], used, rand)
    const pcs = p.flatMap((c) => chordPcs(0, c as ChordId))
    const decided = p.includes('1') && pcs.includes(5) && pcs.includes(11)
    if (decided && p[0] !== '6m' && p[3] !== '6m' && (level > 0 || p[3] === '1')) return p
  }
}

/** 1の候補。正解の1と、まぎらわしい音を混ぜて並べる */
export function keyCandidates(level: number, rand: Rand = Math.random): Degree[] {
  const shuffle = (xs: Degree[]) =>
    xs.map((x) => [rand(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x)
  const decoys = shuffle(level === 0 ? [2, 4, 5] : [2, 3, 4, 5]).slice(0, level === 0 ? 2 : 4)
  return shuffle([1, ...decoys])
}
