interface Props {
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}

export const Main = (props: Props) => (
  <button type="button" {...props} className="flex-1 rounded-lg bg-ink text-lg font-bold text-card disabled:opacity-30" />
)

export const Sub = (props: Props) => (
  <button
    type="button"
    {...props}
    className="min-h-12 rounded-lg bg-card text-sm font-bold ring-1 ring-line disabled:opacity-40"
  />
)
