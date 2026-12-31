import { logPath } from '../../config/views'
import { OTHER_KEY, topWithOther } from '../../lib/charts'
import { subcategoryTotals } from '../../lib/ledger'
import { colorSlots, periodLabel, periodParam } from '../../lib/reports'
import type { FlowCategory, Period, Posting, Subcategory } from '../../types/domain'
import { PieChart } from '../charts/PieChart'
import { ChartCard } from './ChartCard'
import { PeriodToggle } from './PeriodToggle'

interface Props {
  title: string
  category: FlowCategory
  postings: readonly Posting[]
  subcategories: readonly Subcategory[]
  year: number
  month: number | null
  fallbackMonth: number
  onMonth: (month: number | null) => void
}

export function SubcategoryPie(props: Props) {
  const { title, category, postings, subcategories, year, month } = props
  const period: Period = month === null ? { year } : { year, month }

  const slicesFor = (p: Period) =>
    topWithOther(subcategoryTotals(postings, category, { period: p }), subcategories)
  const slices = slicesFor(period)
  const ranking = slicesFor({ year }).map((s) => s.key)
  const slots = colorSlots(slices.filter((s) => s.key !== OTHER_KEY).map((s) => s.key), ranking)

  return (
    <ChartCard title={title}>
      <PeriodToggle name={title} year={year} month={month} fallbackMonth={props.fallbackMonth} onChange={props.onMonth} />
      {slices.length === 0 ? (
        <p className="mt-3 text-muted">Nothing recorded in {periodLabel(period)}.</p>
      ) : (
        <PieChart title={`${title}, ${periodLabel(period)}`}
          slices={slices.map((slice, i) => ({
            key: slice.key,
            label: slice.label,
            cents: slice.valueCents,
            color: slice.key === OTHER_KEY
              ? 'var(--color-series-other)'
              : `var(--color-series-${(slots[i] ?? 0) + 1})`,
            href: logPath(category, { period: periodParam(period), subcategoryIds: slice.subcategoryIds }),
          }))} />
      )}
    </ChartCard>
  )
}
