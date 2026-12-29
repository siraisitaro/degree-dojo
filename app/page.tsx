'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import Nav from '@/components/Nav'
import Num from '@/components/Num'
import Segmented from '@/components/Segmented'
import { FN_FILL, fnOf } from '@/components/colors'
import { type Mode, LEVELS, MODES, MODE_LABEL, PATH } from '@/lib/quiz'
import { isCleared, lastDays, levelAccuracy, recommend, remaining } from '@/lib/stats'
import { type Settings, type Store, DEFAULT_SETTINGS, load, updateSettings } from '@/lib/storage'

const HINT: Record<Mode, string> = {
  note: 'キーを聴いて、1つの音が何番目かを当てる。',
  chord: 'キーを聴いて、1つのコードが何番かを当てる。',
  prog: '4つのコードを聴いて、番号を順番に並べる。',
  key: 'キーを教わらずに進行を聴いて、1の音を探す。',
  flow: '止まらない演奏を聴きながら、番号をつけていく。',
}

export default function Home() {
  const [store, setStore] = useState<Store>({ attempts: [], settings: DEFAULT_SETTINGS })
  useEffect(() => setStore(load()), [])

  const { attempts, settings } = store
  const mode = settings.lastMode
  const set = (patch: Partial<Settings>) => setStore({ attempts, settings: updateSettings(patch) })
  const today = lastDays(attempts, 1)[0].count
  const last = Math.min(settings.lastLevel[mode], LEVELS[mode].length - 1)
  const rec = recommend(attempts)
  const left = remaining(attempts)

  return (
    <main className="px-4 pb-28 pt-6">
      <header className="mb-5 flex items-baseline justify-between">
        <h1 className="text-2xl font-black">ディグリー道場</h1>
        <p className="text-sm text-sub">{today > 0 ? `今日 ${today}問` : '今日はまだ0問'}</p>
      </header>

      <Link
        href={`/play/?mode=${rec.mode}&level=${rec.level}`}
        className="block rounded-lg bg-ink px-4 py-4 text-card"
      >
        <span className="block text-lg font-bold">おまかせで練習</span>
        <span className="text-sm opacity-80">
          {MODE_LABEL[rec.mode]} Lv.{rec.level + 1} {LEVELS[rec.mode][rec.level].title}
        </span>
      </Link>

      <section className="mb-8 mt-4">
        <h2 className="flex items-baseline justify-between gap-2 text-sm">
          <b>曲を聴くと数字が浮かぶまで</b>
          <span className="text-sub">
            {PATH.length - left.length}/{PATH.length} 卒業
          </span>
        </h2>
        <ol className="mt-2 flex gap-1" aria-hidden>
          {PATH.map((p) => {
            const now = p.mode === rec.mode && p.level === rec.level
            return (
              <li
                key={`${p.mode}${p.level}`}
                className={`h-2.5 flex-1 rounded-sm ${left.includes(p) ? (now ? 'bg-ink' : 'bg-line') : 'bg-fnT'}`}
              />
            )
          })}
        </ol>
      </section>

      <h2 className="mb-2 text-sm font-bold">自分で選ぶ</h2>
      <Segmented
        label="練習の種類"
        value={mode}
        options={MODES.map((m) => [m, MODE_LABEL[m]])}
        onChange={(m) => set({ lastMode: m })}
      />
      <p className="mb-4 mt-3 text-sm text-sub">{HINT[mode]}</p>

      <ul className="space-y-2.5">
        {LEVELS[mode].map((lv, i) => {
          const acc = levelAccuracy(attempts, mode, i)
          return (
            <li key={i}>
              <Link
                href={`/play/?mode=${mode}&level=${i}`}
                className={`block rounded-lg bg-card p-3.5 ${i === last ? 'ring-2 ring-ink' : 'ring-1 ring-line'}`}
              >
                <div className="mb-2.5 flex items-baseline justify-between gap-2">
                  <span className="font-bold">
                    <span className="mr-2 font-num font-extrabold">Lv.{i + 1}</span>
                    {lv.title}
                  </span>
                  <span className="shrink-0 text-sm text-sub">
                    {isCleared(attempts, mode, i) && '卒業 '}
                    {acc ? `正答率 ${Math.round(acc.rate * 100)}%` : '未挑戦'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {lv.pool.map((item) => (
                    <span key={item} className={`rounded px-1.5 py-1 text-base ${FN_FILL[fnOf(mode, item)]}`}>
                      <Num mode={mode} item={item} seventh={lv.seventh} />
                    </span>
                  ))}
                </div>
              </Link>
            </li>
          )
        })}
      </ul>

      <section className="mt-8 space-y-4">
        <div>
          <h2 className="mb-2 text-sm font-bold">正解したあと</h2>
          <Segmented
            label="正解したあと"
            value={settings.autoNext ? 'auto' : 'tap'}
            options={[['auto', '自動で次へ'], ['tap', 'タップで次へ']]}
            onChange={(v) => set({ autoNext: v === 'auto' })}
          />
        </div>
        <div>
          <h2 className="mb-2 text-sm font-bold">キー</h2>
          <Segmented
            label="キー"
            value={settings.keyMode}
            options={[['fixed', 'いつもC'], ['session', '10問ごと'], ['every', '毎問変える']]}
            onChange={(keyMode) => set({ keyMode })}
          />
        </div>
        <div>
          <h2 className="mb-2 text-sm font-bold">速さ</h2>
          <Segmented
            label="速さ"
            value={settings.tempo}
            options={[['slow', 'ゆっくり'], ['normal', 'ふつう'], ['fast', '速い']]}
            onChange={(tempo) => set({ tempo })}
          />
        </div>
      </section>
      <Nav />
    </main>
  )
}
