import { monthOptions } from './monthOptions'

interface Props {
  name: string
  year: number
  month: number | null // null = whole year
  fallbackMonth: number
  onChange: (month: number | null) => void
}

export function PeriodToggle({ name, year, month, fallbackMonth, onChange }: Props) {
  const button = (label: string, pressed: boolean, next: number | null) => (
    <button type="button" aria-pressed={pressed} onClick={() => onChange(next)}
      className={`min-h-11 rounded-lg px-4 font-semibold ${pressed ? 'bg-ink text-white' : 'text-muted'}`}>
      {label}
    </button>
  )
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label={`${name} period`} className="flex rounded-xl border border-line p-0.5">
        {button('Year', month === null, null)}
        {button('Month', month !== null, month ?? fallbackMonth)}
      </div>
      {month !== null && (
        <select aria-label={`${name} month`} value={month} onChange={(e) => onChange(Number(e.target.value))}
          className="min-h-12 rounded-xl border border-line bg-white px-2 text-base">
          {monthOptions(year)}
        </select>
      )}
    </div>
  )
}
