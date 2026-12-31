import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { useAuth } from '../../auth/authContext'
import { downloadBackup } from '../../lib/backup'
import { errorMessage } from '../../lib/forms'
import { useFinance } from '../../state/financeContext'
import type { ImportMode, ImportPreview } from '../../storage'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { primaryButton, secondaryButton } from '../ui/styles'

const MAX_BYTES = 10 * 1024 * 1024

interface Pending {
  name: string
  json: string
  preview: ImportPreview
}

export function BackupPanel() {
  const { data, exportJson, previewImport, importJson } = useFinance()
  const { account } = useAuth()
  const [mode, setMode] = useState<ImportMode>('merge')
  const [pending, setPending] = useState<Pending | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null)

  const fail = (error: unknown) => {
    setPending(null)
    setMessage({ text: errorMessage(error), failed: true })
  }

  const exportNow = async () => {
    try {
      downloadBackup(await exportJson())
      setMessage({ text: 'Backup file created. Check your downloads.', failed: false })
    } catch (error) {
      fail(error)
    }
  }

  const prepare = async (name: string, json: string, nextMode: ImportMode) => {
    try {
      setPending({ name, json, preview: await previewImport(json, nextMode) })
      setMessage(null)
    } catch (error) {
      fail(error)
    }
  }

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    if (file.size > MAX_BYTES) fail(new Error('That file is too large to be a backup.'))
    else await prepare(file.name, await file.text(), mode)
    input.value = '' // allow choosing the same file again
  }

  const changeMode = (next: ImportMode) => {
    setMode(next)
    if (pending) void prepare(pending.name, pending.json, next)
  }

  const apply = async () => {
    if (!pending) return
    setBusy(true)
    try {
      await importJson(pending.json, pending.preview.mode)
      setMessage({ text: 'Import finished.', failed: false })
      setPending(null)
    } catch (error) {
      fail(error)
    }
    setConfirming(false)
    setBusy(false)
  }

  const preview = pending?.preview

  return (
    <section className="rounded-2xl border border-line bg-white p-4">
      <h2 className="text-lg font-semibold">Backup</h2>
      <p className="mt-1 text-sm text-muted">{account ? 'Data is saved to your account.' : 'Data is stored only in this browser.'} The backup file is not encrypted, so keep it somewhere private.</p>
      <button type="button" onClick={() => void exportNow()} className={`${primaryButton} mt-3`}>Export backup</button>

      <fieldset className="mt-4">
        <legend className="font-semibold">Import a backup</legend>
        {([['merge', 'Merge', 'Add what is missing. Your current copy wins.'],
          ['replace', 'Replace', 'Swap all data for the file.']] as const).map(([value, label, hint]) => (
          <label key={value} className="mt-1 flex min-h-11 items-start gap-2 py-1">
            <input type="radio" name="import-mode" className="mt-1 size-5 accent-brand"
              checked={mode === value} onChange={() => changeMode(value)} />
            <span>{label}<span className="block text-sm text-muted">{hint}</span></span>
          </label>
        ))}
        <label className="mt-2 block text-sm font-medium">
          Backup file
          <input type="file" accept="application/json,.json" onChange={(e) => void choose(e)}
            className="mt-1 block min-h-11 w-full text-base file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-brand file:bg-white file:px-3 file:font-semibold file:text-brand" />
        </label>
      </fieldset>

      {pending && preview && (
        <div className="mt-3 rounded-xl border border-line bg-paper p-3">
          <p className="font-semibold break-all">{pending.name}</p>
          <table className="mt-2 w-full text-sm tabular-nums">
            <thead>
              <tr className="text-muted">
                <th className="text-left font-medium"><span className="sr-only">Where</span></th>
                <th className="text-right font-medium">Entries</th>
                <th className="text-right font-medium">Subcategories</th>
              </tr>
            </thead>
            <tbody>
              {([['Now', preview.current], ['In file', preview.incoming], ['After import', preview.result]] as const)
                .map(([label, counts]) => (
                  <tr key={label}>
                    <th scope="row" className="py-1 text-left font-medium">{label}</th>
                    <td className="text-right">{counts.entries}</td>
                    <td className="text-right">{counts.subcategories}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          <p className="mt-2 text-sm">
            Adds {preview.entriesAdded}, removes {preview.entriesRemoved}
            {preview.mode === 'merge' && `, keeps your copy of ${preview.entriesKeptLocal}`}.
          </p>
          {data.settings.retentionMode === 'delete' && (
            <p className="mt-1 text-sm text-danger">Retention is set to delete: old entries from this file will be removed the next time the app opens.</p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setPending(null)} className={secondaryButton}>Cancel</button>
            <button type="button" disabled={busy} className={primaryButton}
              onClick={() => (preview.mode === 'replace' ? setConfirming(true) : void apply())}>
              {preview.mode === 'replace' ? 'Replace data' : 'Merge data'}
            </button>
          </div>
        </div>
      )}

      <p role="status" className={`mt-2 font-medium ${message?.failed ? 'text-danger' : 'text-success'}`}>{message?.text}</p>

      {confirming && preview && (
        <ConfirmDialog title="Replace all data?" confirmLabel="Replace" busy={busy}
          onConfirm={() => void apply()} onCancel={() => setConfirming(false)}>
          <p>{preview.entriesRemoved} current entries are not in this file and will be lost. Export a backup first if unsure.</p>
        </ConfirmDialog>
      )}
    </section>
  )
}
