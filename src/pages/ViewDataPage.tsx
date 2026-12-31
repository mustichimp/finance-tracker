import { Link } from 'react-router'
import { PieChart } from '../components/charts/PieChart'
import { SelectField } from '../components/ui/Field'
import { textLink } from '../components/ui/styles'
import { ChartCard } from '../components/view/ChartCard'
import { MonthlyBars } from '../components/view/MonthlyBars'
import { monthOptions } from '../components/view/monthOptions'
import { PeriodToggle } from '../components/view/PeriodToggle'
import { SubcategoryPie } from '../components/view/SubcategoryPie'
import { SummaryCard } from '../components/view/SummaryCard'
import { CATEGORY_UI } from '../config/categories'
import { logPath } from '../config/views'
import { comparisonSlices } from '../lib/charts'
import { dateParts } from '../lib/dates'
import { categoryTotal, recognizedPostings } from '../lib/ledger'
import { availableYears, balanceForPeriod, periodLabel, periodParam, periodEnd } from '../lib/reports'
import { pruneCutoff } from '../lib/retention'
import { useFinance } from '../state/financeContext'
import { useQueryState } from '../state/useQueryState'
import { CATEGORIES } from '../types/domain'
import type { Period } from '../types/domain'

const toMonth = (value: string | null): number | null => {
  const month = Number(value)
  return Number.isInteger(month) && month >= 1 && month <= 12 ? month : null
}

export function ViewDataPage() {
  const { data, today } = useFinance()
  const [params, update] = useQueryState()

  const now = dateParts(today)
  const years = availableYears(data, today)
  const year = years.find((y) => String(y) === params.get('y')) ?? now.year
  const fallbackMonth = year === now.year ? now.month : 12
  const postings = recognizedPostings(data.entries, today)

  const summaryMonth = toMonth(params.get('sm'))
  const summary: Period = summaryMonth === null ? { year } : { year, month: summaryMonth }
  const comparisonMonth = toMonth(params.get('cm'))
  const comparison: Period = comparisonMonth === null ? { year } : { year, month: comparisonMonth }
  const setMonth = (key: string) => (month: number | null) =>
    update({ [key]: month === null ? null : String(month) })

  const deletedHistory = data.settings.retentionMode === 'delete' && periodEnd(summary) < pruneCutoff(today)

  return (
    <>
      <h1 className="text-2xl font-semibold">View Data</h1>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <SelectField label="Year" value={year} onChange={(y) => update({ y })}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </SelectField>
        <SelectField label="Summary month" value={summaryMonth ?? ''} onChange={(sm) => update({ sm: sm || null })}>
          <option value="">Whole year</option>
          {monthOptions(year)}
        </SelectField>
      </div>

      <div className="mt-3 space-y-3">
        {CATEGORIES.map((category) => {
          const ui = CATEGORY_UI[category]
          const options = data.subcategories.filter((s) => s.category === category)
          const key = `${category}Sub`
          const selected = options.find((s) => s.id === params.get(key))?.id ?? ''
          const subcategoryIds = selected ? [selected] : undefined
          const live = periodEnd(summary) >= today

          const cents = category === 'loan'
            ? balanceForPeriod(data, summary, today, subcategoryIds)
            : categoryTotal(postings, category, { period: summary, ...(subcategoryIds && { subcategoryIds }) })
          const caption = category !== 'loan'
            ? `In ${periodLabel(summary)}`
            : live ? 'Outstanding now' : `At end of ${periodLabel(summary)}`
          // The live loan balance spans all history, so don't narrow its log to one year.
          const wholeLiveLoan = category === 'loan' && live && summaryMonth === null

          return (
            <SummaryCard key={category} title={ui.title} bar={ui.bar} cents={cents} caption={caption}
              options={options} value={selected} onChange={(id) => update({ [key]: id || null })}
              href={logPath(category, {
                ...(!wholeLiveLoan && { period: periodParam(summary) }),
                ...(subcategoryIds && { subcategoryIds }),
              })} />
          )
        })}
      </div>
      {deletedHistory && (
        <p className="mt-2 text-sm text-muted">Retention is set to delete, so totals for this period may be incomplete.</p>
      )}

      <nav aria-label="Log histories" className="mt-4 grid grid-cols-3 gap-2">
        {CATEGORIES.map((category) => (
          <Link key={category} to={logPath(category)}
            className="flex min-h-12 items-center justify-center rounded-xl border border-brand bg-white px-1 text-center text-sm font-semibold text-brand">
            {CATEGORY_UI[category].title} log
          </Link>
        ))}
      </nav>

      <div className="mt-5 space-y-4">
        <MonthlyBars title="Expenses by month" category="expense" postings={postings} year={year} />
        <MonthlyBars title="Earnings by month" category="earning" postings={postings} year={year} />

        <ChartCard title="Expenses vs. earnings">
          <PeriodToggle name="Expenses vs. earnings" year={year} month={comparisonMonth}
            fallbackMonth={fallbackMonth} onChange={setMonth('cm')} />
          {comparisonSlices(postings, comparison).every((s) => s.valueCents === 0) ? (
            <p className="mt-3 text-muted">Nothing recorded in {periodLabel(comparison)}.</p>
          ) : (
            <PieChart title={`Expenses vs. earnings, ${periodLabel(comparison)}`}
              slices={comparisonSlices(postings, comparison).map((s) => ({
                key: s.key,
                label: s.label,
                cents: s.valueCents,
                color: `var(--color-${s.key})`,
                href: logPath(s.key, { period: periodParam(comparison) }),
              }))} />
          )}
        </ChartCard>

        <SubcategoryPie title="Expense subcategories" category="expense" postings={postings}
          subcategories={data.subcategories} year={year} month={toMonth(params.get('em'))}
          fallbackMonth={fallbackMonth} onMonth={setMonth('em')} />
        <SubcategoryPie title="Earning subcategories" category="earning" postings={postings}
          subcategories={data.subcategories} year={year} month={toMonth(params.get('nm'))}
          fallbackMonth={fallbackMonth} onMonth={setMonth('nm')} />
      </div>

      <Link to="/settings" className={`${textLink} mt-4 self-center`}>Backup and settings</Link>
    </>
  )
}
