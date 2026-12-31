import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useAuth } from '../auth/authContext'
import { supabase } from '../auth/client'
import { primaryButton, secondaryButton } from '../components/ui/styles'
import { todayLocal } from '../lib/dates'
import { errorMessage } from '../lib/forms'
import { createStorage } from '../storage'
import type { StorageAdapter } from '../storage'
import { watchLedger } from '../storage/supabaseDocumentStore'
import type { AppData, ISODate } from '../types/domain'
import { FinanceContext } from './financeContext'
import type { FinanceContextValue } from './financeContext'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: AppData; today: ISODate; recoveryNotice: string | null; stale: string | null }

// Created on first use: touching localStorage throws when the browser blocks storage.
function lazyStorage(userId: string | null): () => StorageAdapter {
  let adapter: StorageAdapter | null = null
  return () => (adapter ??= createStorage(
    userId && supabase ? { client: supabase, userId } : undefined,
  ))
}

/** Each call starts a load and says later whether it is still the newest one. */
function loadTracker(): () => () => boolean {
  let latest = 0
  return () => {
    const mine = ++latest
    return () => mine === latest
  }
}

/** Remounted (via `key`) whenever the account changes, so data never carries across. */
export function FinanceProvider({ children }: { children: ReactNode }) {
  const { account, signOut } = useAuth()
  const userId = account?.id ?? null
  const [state, setState] = useState<State>({ status: 'loading' })
  const [getAdapter] = useState(() => lazyStorage(userId))
  const [startLoad] = useState(loadTracker)

  const refresh = useCallback(async () => {
    const isLatest = startLoad()
    try {
      const db = getAdapter()
      const recoveryNotice = await db.getRecoveryNotice()
      const data = await db.snapshot()
      if (!isLatest()) return // a newer load has started
      setState({ status: 'ready', data, today: todayLocal(), recoveryNotice, stale: null })
    } catch (error) {
      if (!isLatest()) return
      const message = errorMessage(error)
      // Keep showing what we have if only the reload failed (for example, offline).
      setState((previous) => previous.status === 'ready'
        ? { ...previous, stale: message }
        : { status: 'error', message })
    }
  }, [getAdapter, startLoad])

  useEffect(() => {
    const start = async () => {
      try {
        await getAdapter().runRetention() // no-op unless the user opted in
      } catch {
        // refresh() reports storage problems
      }
      await refresh()
    }
    void start()

    // Catch up after another tab or device writes, or after midnight while backgrounded.
    const sync = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    window.addEventListener('storage', sync)
    window.addEventListener('online', sync)
    document.addEventListener('visibilitychange', sync)
    const unwatch = userId && supabase ? watchLedger(supabase, userId, () => void refresh()) : null
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('online', sync)
      document.removeEventListener('visibilitychange', sync)
      unwatch?.()
    }
  }, [getAdapter, refresh, userId])

  const value = useMemo<FinanceContextValue | null>(() => {
    if (state.status !== 'ready') return null
    const mutate = async <T,>(run: (db: StorageAdapter) => Promise<T>): Promise<T> => {
      const result = await run(getAdapter())
      await refresh()
      return result
    }
    return {
      data: state.data,
      today: state.today,
      recoveryNotice: state.recoveryNotice,
      syncError: state.stale,
      createSubcategory: (input) => mutate((db) => db.createSubcategory(input)),
      createEntry: async (input) => { await mutate((db) => db.createEntry(input)) },
      createDistributedExpense: async (input) => {
        await mutate((db) => db.createDistributedExpense(input))
      },
      dismissRecoveryNotice: () => mutate((db) => db.dismissRecoveryNotice()),
      deleteEntry: async (id) => { await mutate((db) => db.deleteWithReversal(id)) },
      exportJson: () => getAdapter().exportJson(),
      previewImport: (json, mode) => getAdapter().previewImport(json, mode),
      importJson: async (json, mode) => { await mutate((db) => db.importJson(json, mode)) },
      setRetention: (retentionMode) =>
        mutate(async (db) => {
          await db.saveSettings({ retentionMode })
          return db.runRetention()
        }),
    }
  }, [state, getAdapter, refresh])

  if (state.status === 'error') {
    return (
      <main role="alert" className="mx-auto max-w-md p-6">
        <h1 className="text-xl font-semibold">Your data could not be opened</h1>
        <p className="mt-2 text-muted">{state.message}</p>
        {account ? (
          <div className="mt-4 space-y-3">
            <button type="button" className={primaryButton}
              onClick={() => window.location.reload()}>
              Try again
            </button>
            <button type="button" className={secondaryButton} onClick={() => void signOut()}>Sign out</button>
          </div>
        ) : (
          <p className="mt-2 text-muted">Allow site storage for this page, then reload.</p>
        )}
      </main>
    )
  }
  if (!value) return <p className="p-6 text-muted">Loading…</p>
  return <FinanceContext value={value}>{children}</FinanceContext>
}
