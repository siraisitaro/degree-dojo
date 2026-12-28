'use client'

import { useEffect, useState } from 'react'
import Nav from '@/components/Nav'
import Num from '@/components/Num'
import Segmented from '@/components/Segmented'
import { FN_FILL, fnOf } from '@/components/colors'
import { type Attempt, itemText } from '@/lib/quiz'
import { confusions, itemAccuracy, lastDays, speed } from '@/lib/stats'
import { load } from '@/lib/storage'
import { BORROWED, DEGREES, DIATONIC } from '@/lib/theory'

type Ear = 'note' | 'chord'

export default function Stats() {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null)
  const [ear, setEar] = useState<Ear>('chord')
  useEffect(() => {
    const s = load()
    setAttempts(s.attempts)
    setEar(s.settings.lastMode === 'note' ? 'note' : 'chord')
  }, [])
  if (!attempts) return <Nav />

  const days = lastDays(attempts, 14)
  const practiced = days.filter((d) => d.count > 0).length
  const rows = (ear === 'note' ? DEGREES.map(String) : [...DIATONIC, ...BORROWED])
    .map((item) => ({ item, acc: itemAccuracy(attempts, ear, item) }))
    .filter((r) => r.acc !== null)
  const mixups = confusions(attempts, ear).slice(0, 5)

  const fast = speed(attempts, ear)

  return (
    <main className="px-4 pb-28 pt-6">
      <h1 className="mb-5 text-2xl font-black">成績</h1>

      <section className="mb-8">
        <h2 className="mb-3 font-bold">
          この2週間で {practiced}日 練習
        </h2>
        <ol className="grid grid-cols-7 gap-1.5">
          {days.map(({ date, count }) => (
            <li
              key={date.toDateString()}
              aria-label={`${date.getMonth() + 1}月${date.getDate()}日 ${count}回答`}
              className={`rounded-md py-1.5 text-center ${count > 0 ? 'bg-ink text-card' : 'border border-line text-sub'}`}
            >
              <span className="block text-xs">{date.getDate()}日</span>
              <span className="font-num text-lg font-bold">{count}</span>
            </li>
          ))}
        </ol>
      </section>

      <Segmented
        label="単音かコードか"
        value={ear}
        options={[['note', '単音'], ['chord', 'コード']]}
        onChange={setEar}
      />

      {rows.length === 0 ? (
        <p className="mt-6 text-sub">まだ記録がありません。練習で10問解くと、ここに得意と苦手が出ます。</p>
      ) : (
        <>
          {fast && (
            <section className="mt-6">
              <h2 className="font-bold">番号が浮かぶまで</h2>
              <p className="mt-1">
                <b className="font-num text-4xl font-extrabold">{fast.now.toFixed(1)}</b> 秒
                {fast.before !== null && <span className="ml-3 text-sub">はじめの頃は {fast.before.toFixed(1)}秒</span>}
              </p>
              <p className="mt-1 text-sm text-sub">
                {ear === 'note' ? '単音' : 'コード'}クイズで正解したときの、直近30問の中央値。流しでは1コードが3秒弱で過ぎるので、それより速く浮かぶのが目安です。
              </p>
            </section>
          )}
          <section className="mt-8">
            <h2 className="mb-3 font-bold">番号ごとの正答率</h2>
            <ul className="space-y-2">
              {rows.map(({ item, acc }) => (
                <li key={item} className="flex items-center gap-3">
                  <span className="w-12 text-xl">
                    <Num mode={ear} item={item} />
                  </span>
                  <span className="h-5 flex-1 overflow-hidden rounded bg-line">
                    <span
                      className={`block h-full ${FN_FILL[fnOf(ear, item)]}`}
                      style={{ width: `${acc!.rate * 100}%` }}
                    />
                  </span>
                  <span className="w-24 text-right text-sm">
                    <b className="font-num text-base">{Math.round(acc!.rate * 100)}%</b>
                    <span className="ml-1 text-sub">{acc!.n}問</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-sub">それぞれ直近30問まで。</p>
          </section>

          <section className="mt-8">
            <h2 className="mb-2 font-bold">混同しがちな組</h2>
            {mixups.length === 0 ? (
              <p className="text-sub">2回以上くり返した間違いはありません。</p>
            ) : (
              <ul className="divide-y divide-line">
                {mixups.map((m) => (
                  <li key={`${m.a}${m.g}`} className="flex justify-between py-2.5">
                    <span>
                      <b className="font-num">{itemText(ear, m.a)}</b> を <b className="font-num">{itemText(ear, m.g)}</b> と答えがち
                    </span>
                    <span className="text-sub">{m.n}回</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
      <p className="mt-8 text-sm text-sub">記録はこの端末のブラウザだけに保存されます。</p>
      <Nav />
    </main>
  )
}
