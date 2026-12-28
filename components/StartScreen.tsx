import Link from 'next/link'
import { type Mode, LEVELS, MODE_LABEL } from '@/lib/quiz'

export default function StartScreen({ mode, level, onStart }: { mode: Mode; level: number; onStart: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-xl font-black">
        {MODE_LABEL[mode]} Lv.{level + 1} {LEVELS[mode][level].title}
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
