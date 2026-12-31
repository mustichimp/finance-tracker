import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { todayLocal } from '../lib/dates'
import { errorMessage } from '../lib/forms'
import { createStorage } from '../storage'
import type { StorageAdapter } from '../storage'
import type { AppData, ISODate } from '../types/domain'
import { FinanceContext } from './financeContext'
import type { FinanceContextValue } from './financeContext'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: AppData; today: ISODate; recoveryNotice: string | null }

// Created on first use: touching localStorage throws when the browser blocks storage.
function lazyStorage(): () => StorageAdapter {
  let adapter: StorageAdapter | null = null
  return () => (adapter ??= createStorage())
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [getAdapter] = useState(lazyStorage)

  const refresh = useCallback(async () => {
    try {
      const db = getAdapter()
      const recoveryNotice = await db.getRecoveryNotice()
      const data = await db.snapshot()
      setState({ status: 'ready', data, today: todayLocal(), recoveryNotice })
    } catch (error) {
      setState({ status: 'error', message: errorMessage(error) })
    }
  }, [getAdapter])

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

    // Catch up after another tab writes, or after midnight while backgrounded.
    const sync = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    window.addEventListener('storage', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.removeEventListener('storage', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [getAdapter, refresh])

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
        <p className="mt-2 text-muted">Allow site storage for this page, then reload.</p>
      </main>
    )
  }
  if (!value) return <p className="p-6 text-muted">Loading…</p>
  return <FinanceContext value={value}>{children}</FinanceContext>
}
