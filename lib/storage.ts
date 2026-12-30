import type { Attempt, Item, Mode } from './quiz'

const KEY = 'degreeDojo_v1'
const MAX_ATTEMPTS = 5000

/** session=10問ごとに変える / every=毎問変える */
export type KeyMode = 'session' | 'every'
export type Tempo = 'slow' | 'normal' | 'fast'

/** 自分で選んだ出題範囲。番号は、単音とコードで別々に覚える */
export interface Custom {
  note: Item[]
  chord: Item[]
  /** 単音を上下のオクターブにも散らす */
  wide: boolean
  seventh: boolean
}

export const ALL_KEYS = Array.from({ length: 12 }, (_, i) => i)

export interface Settings {
  /** 1回の問題数。0 は、やめるまで */
  count: number
  /** 出題に使うキー。1つ以上 */
  keys: number[]
  custom: Custom
  keyMode: KeyMode
  tempo: Tempo
  /** 正解したら自動で次の問題へ進む */
  autoNext: boolean
  lastMode: Mode
  lastLevel: Record<Mode, number>
}

export interface Store {
  attempts: Attempt[]
  settings: Settings
}

export const DEFAULT_SETTINGS: Settings = {
  count: 10,
  keys: ALL_KEYS,
  custom: { note: ['1', '3', '5'], chord: ['1', '6m'], wide: false, seventh: false },
  keyMode: 'session',
  tempo: 'normal',
  autoNext: true,
  lastMode: 'chord',
  lastLevel: { note: 0, chord: 0, prog: 0, key: 0, flow: 0 },
}

/** 前の版の「いつもC」は、使うキーがCだけ、に読み替える */
function migrate(old: Partial<Omit<Settings, 'keyMode'>> & { keyMode?: string } = {}): Settings {
  const fixed = old.keyMode === 'fixed'
  const keys = (old.keys ?? []).filter((k) => ALL_KEYS.includes(k))
  return {
    ...DEFAULT_SETTINGS,
    ...old,
    keyMode: old.keyMode === 'every' ? 'every' : 'session',
    keys: fixed ? [0] : keys.length > 0 ? keys : ALL_KEYS,
    custom: { ...DEFAULT_SETTINGS.custom, ...old.custom },
    lastLevel: { ...DEFAULT_SETTINGS.lastLevel, ...old.lastLevel },
  }
}

export function load(): Store {
  const empty = { attempts: [], settings: DEFAULT_SETTINGS }
  if (typeof window === 'undefined') return empty
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Store> | null
    if (!raw) return empty
    return {
      attempts: Array.isArray(raw.attempts) ? raw.attempts : [],
      settings: migrate(raw.settings),
    }
  } catch {
    return empty
  }
}

function save(store: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...store, attempts: store.attempts.slice(-MAX_ATTEMPTS) }))
  } catch (e) {
    console.error('記録を保存できませんでした', e)
  }
}

export function addAttempts(list: Attempt[]): Attempt[] {
  const s = load()
  const attempts = [...s.attempts, ...list]
  save({ ...s, attempts })
  return attempts
}

export function updateSettings(patch: Partial<Settings>): Settings {
  const s = load()
  const settings = { ...s.settings, ...patch }
  save({ ...s, settings })
  return settings
}
