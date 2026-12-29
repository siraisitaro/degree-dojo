import type { Attempt, Mode } from './quiz'

const KEY = 'degreeDojo_v1'
const MAX_ATTEMPTS = 5000

export type KeyMode = 'fixed' | 'session' | 'every'
export type Tempo = 'slow' | 'normal' | 'fast'

export interface Settings {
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
  keyMode: 'session',
  tempo: 'normal',
  autoNext: true,
  lastMode: 'chord',
  lastLevel: { note: 0, chord: 0, prog: 0, key: 0, flow: 0 },
}

export function load(): Store {
  const empty = { attempts: [], settings: DEFAULT_SETTINGS }
  if (typeof window === 'undefined') return empty
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Store> | null
    if (!raw) return empty
    return {
      attempts: Array.isArray(raw.attempts) ? raw.attempts : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...raw.settings,
        lastLevel: { ...DEFAULT_SETTINGS.lastLevel, ...raw.settings?.lastLevel },
      },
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
