import Link from 'next/link'
import { type Mode, levelName } from '@/lib/quiz'

interface Props {
  mode: Mode
  level: number
  count: number
  /** 0 は、やめるまで */
  round: number
  /** 1問でも答えていれば、途中で終えても結果を見せる */
  onEnd?: () => void
}

export default function SessionHeader({ mode, level, count, round, onEnd }: Props) {
  const look = '-ml-2 flex min-h-11 items-center px-2 font-bold text-sub'
  return (
    <header className="flex items-center justify-between">
      {onEnd ? (
        <button type="button" onClick={onEnd} className={look}>
          終える
        </button>
      ) : (
        <Link href="/" className={look}>
          やめる
        </Link>
      )}
      <p className="text-sm font-bold">{levelName(mode, level)}</p>
      <p className="font-num font-bold" aria-label={round ? `${round}問中 ${count}問目` : `${count}問目`}>
        {round ? `${count}/${round}` : `${count}問目`}
      </p>
    </header>
  )
}
