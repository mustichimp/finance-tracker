import { useState } from 'react'
import { useAuth } from '../../auth/authContext'
import { errorMessage } from '../../lib/forms'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { primaryButton, secondaryButton } from '../ui/styles'
import { PrivacyLink } from './PrivacyLink'

export function AccountPanel() {
  const { available, account, error, signIn, signOut, deleteAccount } = useAuth()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  if (!available) return null

  const remove = async () => {
    setBusy(true)
    try {
      await deleteAccount() // signing out remounts the app, so nothing to reset on success
    } catch (e) {
      setFailure(errorMessage(e))
      setConfirming(false)
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-white p-4">
      <h2 className="text-lg font-semibold">Account</h2>
      {account ? (
        <>
          <p className="mt-1 text-sm break-all text-muted">Signed in as {account.email}</p>
          <button type="button" onClick={() => void signOut()} className={`${secondaryButton} mt-3`}>Sign out</button>
          <button type="button" onClick={() => { setFailure(null); setConfirming(true) }}
            className="mt-2 min-h-11 w-full font-semibold text-danger underline underline-offset-4">
            Delete my account and data
          </button>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">Sign in to see your data on any device.</p>
          <button type="button" onClick={() => void signIn()} className={`${primaryButton} mt-3`}>Sign in with Google</button>
        </>
      )}
      {(failure ?? error) && <p role="alert" className="mt-2 text-sm text-danger">{failure ?? error}</p>}
      <div className="mt-1 text-center"><PrivacyLink /></div>

      {confirming && (
        <ConfirmDialog title="Delete your account?" confirmLabel="Delete" busy={busy}
          onConfirm={() => void remove()} onCancel={() => setConfirming(false)}>
          <p>Your account and every entry saved in it will be permanently deleted, on all your devices.</p>
          <p>Export a backup first if you may want them again.</p>
        </ConfirmDialog>
      )}
    </section>
  )
}
