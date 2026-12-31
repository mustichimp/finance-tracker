import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { DeleteDialog } from '../components/logs/DeleteDialog'
import { LogItem } from '../components/logs/LogItem'
import { SelectField } from '../components/ui/Field'
import { textLink } from '../components/ui/styles'
import { CATEGORY_UI, isCategory, modePath } from '../config/categories'
import { errorMessage } from '../lib/forms'
import { logRows, recognizedPostings } from '../lib/ledger'
import { loanBalance } from '../lib/loans'
import { formatCents, sumCents } from '../lib/money'
import {
  balanceForPeriod, monthsWithData, parsePeriod, periodEnd, periodLabel, periodParam,
} from '../lib/reports'
import { useFinance } from '../state/financeContext'
import { useQueryState } from '../state/useQueryState'
import type { Category, LogRow } from '../types/domain'

export function LogPage() {
  const { category } = useParams()
  if (!isCategory(category)) return <Navigate to="/view" replace />
  return <Log key={category} category={category} />
}

function Log({ category }: { category: Category }) {
  const { data, today, deleteEntry } = useFinance()
  const [params, update] = useQueryState()
  const [pending, setPending] = useState<LogRow | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ text: string; failed: boolean } | null>(null)

  const ui = CATEGORY_UI[category]
  const subcategories = data.subcategories.filter((s) => s.category === category)
  const names = new Map(subcategories.map((s) => [s.id, s.name]))

  const period = parsePeriod(params.get('p'))
  const picked = (params.get('sub') ?? '').split(',').filter((id) => names.has(id))
  const subcategoryIds = picked.length > 0 ? picked : undefined
  const subValue = picked.join(',')
  const filter = { ...(subcategoryIds && { subcategoryIds }) }

  // Default: rolling 365 days. A chosen period, or "show older", looks at everything.
  const recent = logRows(data, category, today, filter, 'history')
  const everything = logRows(data, category, today, filter, 'drilldown')
  const olderCount = everything.length - recent.length
  const showOlder = params.get('older') === '1'
  const rows = period
    ? logRows(data, category, today, { ...filter, period }, 'drilldown')
    : showOlder ? everything : recent

  const months = monthsWithData(recognizedPostings(data.entries, today).filter((p) => p.category === category))
  const years = [...new Set(months.map((m) => m.slice(0, 4)))]
  const periodValue = period ? periodParam(period) : ''
  const known = !periodValue || months.includes(periodValue) || years.includes(periodValue)

  const headline = category === 'loan'
    ? {
        label: period && periodEnd(period) < today ? `Balance at end of ${periodLabel(period)}` : 'Outstanding now',
        cents: period ? balanceForPeriod(data, period, today, subcategoryIds) : loanBalance(data, filter),
      }
    : {
        label: period ? `Total for ${periodLabel(period)}` : 'Listed entries, full amounts',
        cents: sumCents(rows.map((r) => r.scopedCents)),
      }

  const confirmDelete = async () => {
    if (!pending) return
    setBusy(true)
    try {
      await deleteEntry(pending.entry.id)
      setStatus({ text: `Deleted ${pending.entry.title}.`, failed: false })
    } catch (error) {
      setStatus({ text: errorMessage(error), failed: true })
    }
    setBusy(false)
    setPending(null)
  }

  return (
    <>
      <h1 className={`text-2xl font-semibold ${ui.text}`}>{ui.title} log</h1>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <SelectField label="Month or year" value={periodValue} onChange={(v) => update({ p: v || null })}>
          <option value="">All months</option>
          {!known && period && <option value={periodValue}>{periodLabel(period)}</option>}
          {years.map((year) => (
            <optgroup key={year} label={year}>
              <option value={year}>All of {year}</option>
              {months.filter((m) => m.startsWith(year)).map((m) => (
                <option key={m} value={m}>{periodLabel(parsePeriod(m)!)}</option>
              ))}
            </optgroup>
          ))}
        </SelectField>
        <SelectField label="Subcategory" value={subValue} onChange={(v) => update({ sub: v || null })}>
          <option value="">All subcategories</option>
          {picked.length > 1 && <option value={subValue}>Other ({picked.length} subcategories)</option>}
          {subcategories.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </SelectField>
      </div>

      {!period && olderCount > 0 && (
        <label className="mt-1 flex min-h-11 items-center gap-2">
          <input type="checkbox" className="size-5 accent-brand" checked={showOlder}
            onChange={(e) => update({ older: e.target.checked ? '1' : null })} />
          Show {olderCount} older than 365 days
        </label>
      )}

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="text-muted">{headline.label}</p>
        <p className="text-xl font-semibold break-all tabular-nums">{formatCents(headline.cents)}</p>
      </div>
      <p className="text-sm text-muted">
        {rows.length} {rows.length === 1 ? 'entry' : 'entries'}, newest first
        {!period && !showOlder && ', last 365 days'}
      </p>
      <p role="status" className={status?.failed ? 'text-danger' : 'text-success'}>{status?.text}</p>

      {rows.length === 0 ? (
        <div className="mt-2 rounded-2xl border border-line bg-white p-4">
          <p className="text-muted">No entries match these filters.</p>
          <Link to={modePath(category, ui.modes[0].id)} className={textLink}>Record an entry</Link>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-line rounded-2xl border border-line bg-white">
          {rows.map((row) => (
            <LogItem key={row.entry.id} row={row} period={period} today={today}
              subcategory={names.get(row.entry.subcategoryId) ?? 'Unknown'}
              onDelete={() => { setStatus(null); setPending(row) }} />
          ))}
        </ul>
      )}

      {pending && (
        <DeleteDialog row={pending} data={data} busy={busy}
          onConfirm={() => void confirmDelete()} onCancel={() => setPending(null)} />
      )}
    </>
  )
}
