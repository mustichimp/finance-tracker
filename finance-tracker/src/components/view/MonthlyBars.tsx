import { Link } from 'react-router'
import { logPath } from '../../config/views'
import { makeDate } from '../../lib/dates'
import { formatMonth } from '../../lib/format'
import { monthlyTotals } from '../../lib/ledger'
import { formatCents } from '../../lib/money'
import { periodParam } from '../../lib/reports'
import type { FlowCategory, Posting } from '../../types/domain'
import { BarChart } from '../charts/BarChart'
import type { BarDatum } from '../charts/BarChart'
import { ChartCard } from './ChartCard'

interface Props {
  title: string
  category: FlowCategory
  postings: readonly Posting[]
  year: number
}

export function MonthlyBars({ title, category, postings, year }: Props) {
  const bars: BarDatum[] = monthlyTotals(postings, category, year).map((cents, i) => {
    const label = formatMonth(makeDate(year, i + 1, 1))
    const href = logPath(category, { period: periodParam({ year, month: i + 1 }) })
    return { key: String(i + 1), short: label.slice(0, 3), label, cents, href }
  })
  const used = bars.filter((b) => b.cents > 0)

  return (
    <ChartCard title={title}>
      {used.length === 0 ? (
        <p className="text-muted">Nothing recorded in {year}.</p>
      ) : (
        <>
          <BarChart bars={bars} title={title} color={`var(--color-${category})`} />
          <details className="mt-2">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium text-brand">Amounts by month</summary>
            <ul className="divide-y divide-line">
              {used.map((b) => (
                <li key={b.key}>
                  <Link to={b.href} className="flex min-h-11 items-center justify-between gap-2">
                    <span>{b.label}</span>
                    <span className="font-semibold tabular-nums">{formatCents(b.cents)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </ChartCard>
  )
}
