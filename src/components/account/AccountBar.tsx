import { useState } from 'react'
import { useAuth } from '../../auth/authContext'
import { secondaryButton } from '../ui/styles'
import { PrivacyLink } from './PrivacyLink'

/** Bottom of Home: sign in (optional), or who is signed in. */
export function AccountBar() {
  const { available, account, error, signIn } = useAuth()
  const [busy, setBusy] = useState(false)
  if (!available) return null

  if (account) {
    return (
      <div className="mt-2 text-center">
        <p className="text-sm break-all text-muted">Synced to {account.email}</p>
        <PrivacyLink />
      </div>
    )
  }

  return (
    <section aria-label="Account" className="mt-4 border-t border-line pt-4 text-center">
      <p className="mb-2 text-sm text-muted">See your data on any device. Signing in is optional.</p>
      <button type="button" disabled={busy} className={secondaryButton}
        onClick={() => {
          setBusy(true)
          void signIn().finally(() => setBusy(false))
        }}>
        Sign in with Google
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      <PrivacyLink />
    </section>
  )
}
