'use client'

import { COUNTS } from '@/lib/quiz'
import { type Settings, ALL_KEYS } from '@/lib/storage'
import { KEYS } from '@/lib/theory'
import Segmented from './Segmented'

const TEMPO = { slow: 'ゆっくり', normal: 'ふつう', fast: '速い' }
const countText = (n: number) => (n ? `${n}問` : 'ずっと')

interface Props {
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
}

export default function PracticeSettings({ settings, onChange }: Props) {
  const { count, keys, keyMode, tempo, autoNext } = settings
  const all = keys.length === ALL_KEYS.length
  const names = keys.length <= 3 ? keys.map((k) => KEYS[k]).join('・') : `${keys.length}つ`

  const toggle = (k: number) => {
    const next = ALL_KEYS.filter((x) => (x === k ? !keys.includes(k) : keys.includes(x)))
    if (next.length > 0) onChange({ keys: next })
  }

  return (
    <details className="group mt-2.5 rounded-lg bg-card ring-1 ring-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
        <span className="shrink-0 font-bold">出題の設定</span>
        <span className="flex items-center gap-1.5 text-right text-sm text-sub">
          <span>{`${countText(count)}、キー${all ? '全部' : names}、${TEMPO[tempo]}`}</span>
          <span aria-hidden className="transition-transform group-open:rotate-180">
            ▾
          </span>
        </span>
      </summary>

      <div className="space-y-5 px-3 pb-4 pt-2">
        <div>
          <h2 className="mb-2 text-sm font-bold">問題の数</h2>
          <Segmented
            label="問題の数"
            value={`${count}`}
            options={COUNTS.map((n) => [`${n}`, countText(n)])}
            onChange={(v) => onChange({ count: Number(v) })}
          />
          <p className="mt-2 text-sm text-sub">途中で終えても、結果は見られます。</p>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-bold">使うキー</h2>
          <Segmented
            label="使うキー"
            value={all ? 'all' : 'some'}
            options={[['all', '12キー全部'], ['some', '自分で選ぶ']]}
            onChange={(v) => onChange({ keys: v === 'all' ? ALL_KEYS : all ? [0] : keys })}
          />
          {!all && (
            <div role="group" aria-label="キーを選ぶ" className="mt-2 grid grid-cols-6 gap-1.5">
              {KEYS.map((name, k) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={keys.includes(k)}
                  onClick={() => toggle(k)}
                  className={`min-h-11 rounded-md font-num text-lg font-bold ${
                    keys.includes(k) ? 'bg-ink text-card' : 'text-sub ring-1 ring-inset ring-line'
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          <p className="mt-2 text-sm text-sub">1探しは、いつも12キー全部です。</p>
        </div>

        {keys.length > 1 && (
          <div>
            <h2 className="mb-2 text-sm font-bold">キーを変えるのは</h2>
            <Segmented
              label="キーを変えるのは"
              value={keyMode}
              options={[['session', '10問ごと'], ['every', '毎問']]}
              onChange={(v) => onChange({ keyMode: v })}
            />
          </div>
        )}

        <div>
          <h2 className="mb-2 text-sm font-bold">速さ</h2>
          <Segmented
            label="速さ"
            value={tempo}
            options={[['slow', TEMPO.slow], ['normal', TEMPO.normal], ['fast', TEMPO.fast]]}
            onChange={(v) => onChange({ tempo: v })}
          />
        </div>

        <div>
          <h2 className="mb-2 text-sm font-bold">正解したあと</h2>
          <Segmented
            label="正解したあと"
            value={autoNext ? 'auto' : 'tap'}
            options={[['auto', '自動で次へ'], ['tap', 'タップで次へ']]}
            onChange={(v) => onChange({ autoNext: v === 'auto' })}
          />
        </div>
      </div>
    </details>
  )
}
