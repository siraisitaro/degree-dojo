'use client'

import { KEYS } from '@/lib/theory'

export default function KeySelect({ value, onChange }: { value: number; onChange: (key: number) => void }) {
  return (
    <label className="flex items-center gap-2 rounded-lg border border-line bg-card px-3 text-sm font-bold">
      キー
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-h-11 bg-card font-num text-lg font-bold text-ink"
      >
        {KEYS.map((k, i) => (
          <option key={k} value={i}>
            {k}
          </option>
        ))}
      </select>
    </label>
  )
}
