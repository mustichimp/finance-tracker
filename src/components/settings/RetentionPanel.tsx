import { useState } from 'react'
import { errorMessage } from '../../lib/forms'
import { expiredCount } from '../../lib/reports'
import { useFinance } from '../../state/financeContext'
import type { RetentionMode } from '../../types/domain'
import { ConfirmDialog } from '../ui/ConfirmDialog'

const OPTIONS: readonly (readonly [RetentionMode, string, string])[] = [
  ['off', 'Keep everything', 'Nothing is removed. Logs still show the last 365 days first.'],
  ['archive', 'Archive old entries', 'Hidden from the recent log, still counted and recoverable with "show older".'],
  ['delete', 'Delete old entries', 'Permanently removed. Loan balance stays correct; past reports will not.'],
]

export function RetentionPanel() {
  const { data, today, setRetention } = useFinance()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null)
  const current = data.settings.retentionMode

  const apply = async (mode: RetentionMode) => {
    setBusy(true)
    try {
      const report = await setRetention(mode)
      const text = report.deleted > 0 ? `Saved. ${report.deleted} deleted.`
        : report.archived > 0 ? `Saved. ${report.archived} archived.` : 'Saved.'
      setMessage({ text, failed: false })
    } catch (error) {
      setMessage({ text: errorMessage(error), failed: true })
    }
    setBusy(false)
    setConfirming(false)
  }

  return (
    <fieldset className="rounded-2xl border border-line bg-white p-4" disabled={busy}>
      <legend className="sr-only">Retention</legend>
      <h2 className="text-lg font-semibold">Entries older than 365 days</h2>
      <p className="mt-1 text-sm text-muted">Applied now and each time the app opens. This year is never touched.</p>
      {OPTIONS.map(([mode, label, hint]) => (
        <label key={mode} className="mt-2 flex min-h-11 items-start gap-2 py-1">
          <input type="radio" name="retention" className="mt-1 size-5 accent-brand"
            checked={current === mode}
            onChange={() => (mode === 'delete' ? setConfirming(true) : void apply(mode))} />
          <span>{label}<span className="block text-sm text-muted">{hint}</span></span>
        </label>
      ))}
      <p role="status" className={`mt-2 font-medium ${message?.failed ? 'text-danger' : 'text-success'}`}>{message?.text}</p>

      {confirming && (
        <ConfirmDialog title="Turn on deletion?" confirmLabel="Turn on" busy={busy}
          onConfirm={() => void apply('delete')} onCancel={() => setConfirming(false)}>
          <p>{expiredCount(data, today, 'delete')} entries will be permanently deleted now, and more as they age.</p>
          <p>Export a backup first if you may want them again.</p>
        </ConfirmDialog>
      )}
    </fieldset>
  )
}
