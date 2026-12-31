import { Link } from 'react-router'
import { formatCents } from '../../lib/money'
import type { Cents } from '../../types/domain'

interface Props {
  title: string
  period: string
  cents: Cents
  bar: string
  href: string
}

export function BalanceCard({ title, period, cents, bar, href }: Props) {
  const amount = formatCents(cents)
  // Step the size down so very large figures stay on one line on narrow phones.
  const size = amount.length > 17 ? 'text-xl' : amount.length > 13 ? 'text-2xl' : 'text-3xl'
  return (
    <section className={`rounded-r-2xl border border-l-4 border-line bg-white ${bar}`}>
      <Link to={href} className="block px-4 py-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        <p className="text-sm text-muted">{period}</p>
      </div>
      <p className={`mt-1 text-right font-semibold break-all tabular-nums ${size}`}>{amount}</p>
      </Link>
    </section>
  )
}
