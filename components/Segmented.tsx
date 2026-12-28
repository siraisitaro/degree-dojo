'use client'

interface Props<T extends string> {
  label: string
  value: T
  options: [T, string][]
  onChange: (v: T) => void
}

export default function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg border border-line bg-card p-1">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
          className={`min-h-11 flex-1 whitespace-nowrap rounded-md px-0.5 text-sm font-bold ${v === value ? 'bg-ink text-card' : 'text-sub'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
