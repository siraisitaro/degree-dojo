import type { Mode } from '@/lib/quiz'
import { type ChordId, type Fn, CHORDS } from '@/lib/theory'

export const FN_FILL: Record<Fn, string> = {
  T: 'bg-fnT text-white',
  S: 'bg-fnS text-[#17202E]',
  D: 'bg-fnD text-white',
  X: 'bg-fnX text-white',
}

export const FN_LABEL: Record<Fn, string> = {
  T: '落ち着く',
  S: '動きだす',
  D: '1に帰りたい',
  X: 'キーの外から',
}

const NOTE_FN: Record<string, Fn> = { '1': 'T', '2': 'S', '3': 'T', '4': 'S', '5': 'T', '6': 'S', '7': 'D' }

export const fnOf = (mode: Mode, item: string): Fn =>
  mode === 'note' ? NOTE_FN[item] : CHORDS[item as ChordId].fn
