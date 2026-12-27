import type { Mode } from '@/lib/quiz'
import { type ChordId, CHORDS, suffixOf } from '@/lib/theory'

/** 数字を大きく、記号を小さく右肩に添える */
export default function Num({ mode, item, seventh = false }: { mode: Mode; item: string; seventh?: boolean }) {
  const id = item as ChordId
  return (
    <span className="whitespace-nowrap font-num font-extrabold leading-none">
      {mode === 'note' ? item : CHORDS[id].degree}
      {mode !== 'note' && <span className="align-super text-[0.5em] font-bold">{suffixOf(id, seventh)}</span>}
    </span>
  )
}
