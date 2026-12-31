import { Link } from 'react-router'
import { formatCents } from '../../lib/money'
import type { Cents, Subcategory } from '../../types/domain'

interface Props {
  title: string
  caption: string
  cents: Cents
  bar: string
  href: string
  options: readonly Subcategory[]
  value: string
  onChange: (id: string) => void
}

export function SummaryCard({ title, caption, cents, bar, href, options, value, onChange }: Props) {
  const amount = formatCents(cents)
  const size = amount.length > 17 ? 'text-xl' : amount.length > 13 ? 'text-2xl' : 'text-3xl'

  return (
    <div className={`rounded-r-2xl border border-l-4 border-line bg-white ${bar}`}>
      <Link to={href} className="block px-4 pt-3 pb-2">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-semibold">{title}</span>
          <span className="text-sm text-muted">{caption}</span>
        </span>
        <span className={`mt-1 block text-right font-semibold break-all tabular-nums ${size}`}>{amount}</span>
        <span className="block text-right text-sm font-medium text-brand underline underline-offset-4">View entries</span>
      </Link>
      <div className="px-4 pb-3">
        <select aria-label={`${title} subcategory`} value={value} onChange={(e) => onChange(e.target.value)}
          className="min-h-11 w-full min-w-0 rounded-lg border border-line bg-white px-2 text-base">
          <option value="">All subcategories</option>
          {options.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
    </div>
  )
}
