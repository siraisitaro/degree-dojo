'use client'

import { useState } from 'react'
import Nav from '@/components/Nav'
import Num from '@/components/Num'
import Segmented from '@/components/Segmented'
import Stairs from '@/components/Stairs'
import { FN_FILL, FN_LABEL, fnOf } from '@/components/colors'
import { usePhrase } from '@/components/usePhrase'
import { BEAT, notePhrase, questionPhrase, resolvePhrase } from '@/lib/audio'
import { PROGRESSIONS, itemText } from '@/lib/quiz'
import { type ChordId, type Degree, type Fn, BORROWED, DEGREES, DIATONIC, KEYS, chordName, noteName } from '@/lib/theory'

type Ear = 'note' | 'chord'

const NOTE_TEXT: Record<string, string> = {
  '1': '家。どこへ行っても、ここに帰ると終わった感じがする。',
  '2': '1の隣。軽く浮いていて、1か3へ動きたくなる。',
  '3': '明るさを決める音。ここが半音下がると暗くなる。',
  '4': '3のすぐ上。半音下の3へ落ちたくなる。',
  '5': '1の次に安定した柱。止まれるが、終わった感じはしない。',
  '6': '5の上に浮いた、やわらかくて少し切ない音。',
  '7': '1まであと半音。いちばん強く1へ上がりたがる。',
}

const CHORD_TEXT: Record<ChordId, string> = {
  '1': '家。曲が終わった感じがするコード。',
  '2m': '4と2音が同じで、役割も近い。5へつなぐのが得意。',
  '3m': '1とも5とも2音が同じ。落ち着くようで落ち着かない、中間の色。',
  '4': '景色がひらく感じ。1から外へ出るときの定番。',
  '5': '1へ帰りたくなるコード。サビ前で待たされる感じはこれ。',
  '6m': '1と2音が同じ、暗いほうの家。マイナーの曲はここが中心になる。',
  '7dim': '5(7)から土台の音を抜いた形。不安定で、すぐ1へ行きたがる。',
  '2': '2mを明るくしたもの。5へ強く進みたがる。',
  '3': '3mを明るくしたもの。6mへ強く進みたがり、切なさが増す。',
  '4m': '4が曇ったもの。1へ帰る直前に置くと泣ける。',
  '5m': '5の「帰りたい力」が消えたもの。ふわっとした浮遊感。',
}

export default function Learn() {
  const [ear, setEar] = useState<Ear>('chord')
  const [key, setKey] = useState(0)
  const [item, setItem] = useState('1')
  const { step, run } = usePhrase()
  const beat = BEAT.normal
  const pool = ear === 'note' ? DEGREES.map(String) : [...DIATONIC, ...BORROWED]
  const fns: Fn[] = ear === 'note' ? ['T', 'S', 'D'] : ['T', 'S', 'D', 'X']

  const phraseOf = (i: string, home: boolean) =>
    ear === 'note'
      ? home
        ? resolvePhrase(key, Number(i) as Degree, 0, beat)
        : notePhrase(key, Number(i) as Degree, 0, beat)
      : questionPhrase(key, home ? [i as ChordId, '1'] : [i as ChordId], false, beat)

  return (
    <main className="px-4 pb-28 pt-6">
      <h1 className="mb-4 text-2xl font-black">学ぶ</h1>

      <div className="mb-5 flex gap-2">
        <div className="flex-1">
          <Segmented
            label="単音かコードか"
            value={ear}
            options={[['note', '単音'], ['chord', 'コード']]}
            onChange={(v) => {
              setEar(v)
              setItem('1')
            }}
          />
        </div>
        <label className="flex items-center gap-2 rounded-lg border border-line bg-card px-3 text-sm font-bold">
          キー
          <select
            value={key}
            onChange={(e) => setKey(Number(e.target.value))}
            className="min-h-11 bg-card font-num text-lg font-bold text-ink"
          >
            {KEYS.map((k, i) => (
              <option key={k} value={i}>
                {k}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mb-4 min-h-36 rounded-lg bg-card p-4 ring-1 ring-line">
        <div className="mb-2 flex items-center gap-3">
          <span className={`rounded-md px-3 py-2 text-3xl ${FN_FILL[fnOf(ear, item)]}`}>
            <Num mode={ear} item={item} />
          </span>
          <span>
            <b className="block text-lg">
              {ear === 'note' ? noteName(key, Number(item) as Degree) : chordName(key, item as ChordId)}
            </b>
            <span className="text-sm text-sub">{FN_LABEL[fnOf(ear, item)]}</span>
          </span>
          {item !== '1' && (
            <button
              type="button"
              onClick={() => void run([{ tag: 'home', phrase: phraseOf(item, true) }])}
              className="ml-auto min-h-11 rounded-lg px-3 text-sm font-bold ring-1 ring-line"
            >
              1へ帰す
            </button>
          )}
        </div>
        <p>{ear === 'note' ? NOTE_TEXT[item] : CHORD_TEXT[item as ChordId]}</p>
      </div>

      <Stairs
        mode={ear}
        pool={pool}
        active={item}
        onTap={(i) => {
          setItem(i)
          void run([{ tag: 'tap', phrase: phraseOf(i, false) }])
        }}
      />
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-sub">
        {fns.map((f) => (
          <li key={f} className="flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded-sm ${FN_FILL[f]}`} />
            {FN_LABEL[f]}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-sub">
        段差は音の間隔。3→4と7→1だけ半分の段差（半音）で、だから4は3へ、7は1へ動きたがります。
      </p>

      <section className="mt-9">
        <h2 className="text-lg font-black">数字で数える理由</h2>
        <p className="mt-2">
          Cのキーの「C→F→G」も、Gのキーの「G→C→D」も、数字ならどちらも「1→4→5」。キーが変わっても同じ進行だとわかります。
        </p>
        <p className="mt-2">
          mはマイナー（暗い響き）。マイナーの曲も、このアプリでは6mを中心に数えます。Amの曲なら、Cを1とします。
        </p>
      </section>

      <section className="mt-9">
        <h2 className="mb-3 text-lg font-black">定番の進行</h2>
        <ul className="space-y-2.5">
          {PROGRESSIONS.map((p) => (
            <li key={p.name}>
              <button
                type="button"
                onClick={() => void run([{ tag: p.name, phrase: questionPhrase(key, p.chords, !!p.seventh, beat) }])}
                aria-label={`${p.name} ${p.chords.map((c) => itemText('prog', c, p.seventh)).join('、')} を聴く`}
                className="w-full rounded-lg bg-card p-3.5 text-left ring-1 ring-line"
              >
                <span className="font-bold">{p.name}</span>
                <span className="my-2.5 grid grid-cols-4 gap-1.5">
                  {p.chords.map((c, i) => (
                    <span
                      key={i}
                      className={`rounded-md py-2 text-center text-2xl ${FN_FILL[fnOf('prog', c)]} ${
                        step?.tag === p.name && step.index === i ? 'ring-4 ring-ink' : ''
                      }`}
                    >
                      <Num mode="prog" item={c} seventh={p.seventh} />
                      <span className="mt-1 block text-xs font-bold">{chordName(key, c, p.seventh)}</span>
                    </span>
                  ))}
                </span>
                <span className="block text-sm text-sub">{p.note}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <Nav />
    </main>
  )
}
