'use client'

import Link from 'next/link'
import { type Mode, choices, customLevel, minChoices } from '@/lib/quiz'
import type { Custom } from '@/lib/storage'
import Num from './Num'
import { FN_FILL, fnOf } from './colors'

interface Props {
  mode: Mode
  custom: Custom
  /** 前回これで練習した */
  current: boolean
  onChange: (custom: Custom) => void
}

/** 出る番号を自分で選ぶ枠。苦手な組だけを集中して聴き分けるため */
export default function CustomLevel({ mode, custom, current, onChange }: Props) {
  const field = mode === 'note' ? 'note' : 'chord'
  const option = mode === 'note' ? 'wide' : 'seventh'
  const picked = custom[field]
  const extra = custom[option]
  const lv = customLevel(mode, picked, extra)

  return (
    <div className={`rounded-lg bg-card p-3.5 ${current ? 'ring-2 ring-ink' : 'ring-1 ring-line'}`}>
      <h3 className="font-bold">出る番号を自分で選ぶ</h3>
      <p className="mb-2.5 text-sm text-sub">聴き分けにくい組だけに絞ると、違いに集中できます。</p>
      <div role="group" aria-label="出る番号" className="grid grid-cols-6 gap-1.5">
        {choices(mode).map((item) => {
          const on = picked.includes(item)
          return (
            <button
              key={item}
              type="button"
              aria-pressed={on}
              onClick={() => onChange({ ...custom, [field]: on ? picked.filter((x) => x !== item) : [...picked, item] })}
              className={`flex min-h-11 items-center justify-center rounded-md text-lg ${
                on ? FN_FILL[fnOf(mode, item)] : 'text-sub ring-1 ring-inset ring-line'
              }`}
            >
              <Num mode={mode} item={item} />
            </button>
          )
        })}
      </div>
      <label className="mt-1 flex min-h-11 items-center gap-2.5 text-sm font-bold">
        <input
          type="checkbox"
          checked={extra}
          onChange={(e) => onChange({ ...custom, [option]: e.target.checked })}
          className="size-5 accent-ink"
        />
        {mode === 'note' ? '高さもバラバラにする' : '7thの響きにする'}
      </label>
      {lv ? (
        <Link
          href={`/play/?mode=${mode}&pool=${lv.pool.join('+')}${extra ? '&extra=1' : ''}`}
          className="mt-1 block rounded-lg bg-ink py-3 text-center font-bold text-card"
        >
          この{lv.pool.length}つで練習
        </Link>
      ) : (
        <p className="mt-1 rounded-lg border border-line py-3 text-center text-sm font-bold text-sub">
          {minChoices(mode)}つ以上選ぶと始められます
        </p>
      )}
    </div>
  )
}
