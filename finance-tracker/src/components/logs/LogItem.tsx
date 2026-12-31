import { inPeriod, monthKey } from '../../lib/dates'
import { formatDate, formatMonth } from '../../lib/format'
import { formatCents } from '../../lib/money'
import type { ISODate, LogRow, Period } from '../../types/domain'

interface Props {
  row: LogRow
  subcategory: string
  period: Period | null
  today: ISODate
  onDelete: () => void
}

export function LogItem({ row, subcategory, period, today, onDelete }: Props) {
  const { entry, allocations, scopedCents } = row
  const sign = entry.kind === 'loan.credit' ? '+' : entry.kind === 'loan.debit' ? '−' : ''
  const when = entry.kind === 'expense.distributed'
    ? `${formatDate(entry.startDate)} to ${formatDate(entry.endDate)}`
    : formatDate(entry.date)

  return (
    <li className="p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold break-words">{entry.title}</p>
          <p className="text-sm text-muted break-words">{subcategory}</p>
          <p className="text-sm text-muted">{when}</p>
          {sign && <p className="text-sm text-muted">{sign === '+' ? 'Credit' : 'Debit'}</p>}
          {entry.archivedAt && <p className="text-sm text-loan">Archived</p>}
        </div>
        <div className="max-w-[55%] text-right">
          <p className="font-semibold break-all tabular-nums">{sign}{formatCents(scopedCents)}</p>
          {period && scopedCents !== entry.amountCents && (
            <p className="text-sm text-muted tabular-nums">of {formatCents(entry.amountCents)}</p>
          )}
        </div>
      </div>

      {allocations.length > 0 && (
        <details className="mt-1">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-brand">
            Monthly allocations ({allocations.length})
          </summary>
          <ul className="max-h-60 divide-y divide-line overflow-y-auto rounded-lg border border-line text-sm">
            {allocations.map((a) => (
              <li key={a.date} className={`flex justify-between gap-2 px-3 py-2 ${period && inPeriod(a.date, period) ? 'bg-paper font-semibold' : ''}`}>
                <span>
                  {formatMonth(a.date)}
                  {monthKey(a.date) > monthKey(today) && <span className="text-muted"> (not counted yet)</span>}
                </span>
                <span className="tabular-nums">{formatCents(a.amountCents)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="flex justify-end">
        <button type="button" onClick={onDelete} aria-label={`Delete ${entry.title}`}
          className="min-h-11 px-2 font-semibold text-danger">
          Delete
        </button>
      </div>
    </li>
  )
}
