import { formatMonth } from '../../lib/format'
import { loanBalance, loanDelta } from '../../lib/loans'
import { formatCents, toCents } from '../../lib/money'
import type { AppData, LogRow } from '../../types/domain'
import { ConfirmDialog } from '../ui/ConfirmDialog'

interface Props {
  row: LogRow
  data: AppData
  busy: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function DeleteDialog({ row, data, busy, onConfirm, onCancel }: Props) {
  const { entry, allocations } = row
  const delta = loanDelta(entry)
  const balance = loanBalance(data)

  return (
    <ConfirmDialog title="Delete this entry?" confirmLabel="Delete" busy={busy}
      onConfirm={onConfirm} onCancel={onCancel}>
      <p className="font-semibold break-words">{entry.title}: {formatCents(entry.amountCents)}</p>
      {allocations.length > 0 && (
        <>
          <p>All {allocations.length} monthly allocations are removed with it:</p>
          <ul className="max-h-40 overflow-y-auto rounded-lg border border-line px-3 py-1">
            {allocations.map((a) => (
              <li key={a.date} className="flex justify-between">
                <span>{formatMonth(a.date)}</span>
                <span className="tabular-nums">{formatCents(a.amountCents)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {delta !== 0 && (
        <p>Loan balance changes from {formatCents(balance)} to {formatCents(toCents(balance - delta))}.</p>
      )}
      <p>This cannot be undone.</p>
    </ConfirmDialog>
  )
}
