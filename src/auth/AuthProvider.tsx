import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './authContext'
import type { Account, AuthContextValue } from './authContext'
import { signInError, supabase } from './client'

export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined: still checking for a saved session.
  const [account, setAccount] = useState<Account | null | undefined>(supabase ? undefined : null)
  const [error, setError] = useState<string | null>(signInError)

  useEffect(() => {
    if (!supabase) return
    // No Supabase calls inside this callback: the library deadlocks if you await one here.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user
      setAccount((previous) => {
        if (!user) return null
        return previous?.id === user.id ? previous : { id: user.id, email: user.email ?? '' }
      })
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const value = useMemo<AuthContextValue>(() => ({
    available: supabase !== null,
    account: account ?? null,
    error,
    async signIn() {
      if (!supabase) return
      setError(null)
      const { error: failure } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin + window.location.pathname },
      })
      if (failure) setError(failure.message)
    },
    async signOut() {
      // 'local' leaves the person's other devices signed in.
      await supabase?.auth.signOut({ scope: 'local' })
    },
    async deleteAccount() {
      if (!supabase) return
      const { error: failure } = await supabase.rpc('delete_my_account')
      if (failure) throw new Error('Could not delete the account. Check your connection and try again.')
      await supabase.auth.signOut({ scope: 'local' })
    },
  }), [account, error])

  if (account === undefined) return <p className="p-6 text-muted">Loading…</p>
  return <AuthContext value={value}>{children}</AuthContext>
}
