import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/authContext'
import { exportBackup } from '../../lib/backup'
import { errorMessage } from '../../lib/forms'
import { useFinance } from '../../state/financeContext'
import { LocalStorageAdapter, STORAGE_KEY } from '../../storage/LocalStorageAdapter'
import type { AppData } from '../../types/domain'
import { primaryButton, secondaryButton } from '../ui/styles'

/** Data recorded on this device without an account, or null. */
async function readDeviceData(): Promise<AppData | null> {
  try {
    if (window.localStorage.getItem(STORAGE_KEY) === null) return null
    const data = await new LocalStorageAdapter().snapshot()
    return data.subcategories.length > 0 ? data : null
  } catch {
    return null
  }
}

// "Not now" lasts until the page is reloaded, not just until Home is left.
const dismissed = new Set<string>()

/** After sign-in, offers to move what is on this device into the account. */
export function MoveLocalData() {
  const { account } = useAuth()
  const { importJson } = useFinance()
  const [local, setLocal] = useState<AppData | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null)

  const accountId = account?.id
  useEffect(() => {
    if (accountId && !dismissed.has(accountId)) void readDeviceData().then(setLocal)
  }, [accountId])

  const move = async () => {
    if (!local) return
    setBusy(true)
    try {
      await importJson(exportBackup(local), 'merge')
      // Removed only after the account has saved it.
      window.localStorage.removeItem(STORAGE_KEY)
      setLocal(null)
      setMessage({ text: 'Moved to your account.', failed: false })
    } catch (error) {
      setMessage({ text: errorMessage(error), failed: true })
    }
    setBusy(false)
  }

  if (!account) return null
  const count = local?.entries.length ?? 0

  return (
    <>
      {local && (
        <section aria-label="Data on this device" className="mt-4 rounded-2xl border border-line bg-white p-4">
          <p className="font-semibold">
            This device has data saved without an account ({count} {count === 1 ? 'entry' : 'entries'}).
          </p>
          <p className="mt-1 text-sm text-muted">Move it into {account.email}? Only do this if it is yours.</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button type="button" className={secondaryButton} onClick={() => { dismissed.add(account.id); setLocal(null) }}>Not now</button>
            <button type="button" className={primaryButton} disabled={busy} onClick={() => void move()}>
              {busy ? 'Moving…' : 'Move it'}
            </button>
          </div>
        </section>
      )}
      <p role="status" className={`mt-1 font-medium ${message?.failed ? 'text-danger' : 'text-success'}`}>{message?.text}</p>
    </>
  )
}
