import Link from 'next/link'
import { type Level, type Mode, levelName } from '@/lib/quiz'

interface Props {
  mode: Mode
  level: number
  lv: Level
  onStart: () => void
}

export default function StartScreen({ mode, level, lv, onStart }: Props) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-xl font-black">
        {levelName(mode, level)} {lv.title}
      </h1>
      <button type="button" onClick={onStart} className="w-full rounded-lg bg-ink py-4 text-lg font-bold text-card">
        音を出して始める
      </button>
      <Link href="/" className="p-3 font-bold text-sub">
        一覧に戻る
      </Link>
    </main>
  )
}
