import { createContext, useContext } from 'react'
import type {
  ImportMode, ImportPreview, NewDatedEntry, NewDistributedExpense, NewSubcategory, RetentionReport,
} from '../storage'
import type { AppData, EntryId, ISODate, RetentionMode, Subcategory } from '../types/domain'

export interface FinanceContextValue {
  data: AppData
  today: ISODate
  recoveryNotice: string | null
  /** Set when the last reload failed, so what is shown may be out of date. */
  syncError: string | null
  createSubcategory(input: NewSubcategory): Promise<Subcategory>
  createEntry(input: NewDatedEntry): Promise<void>
  createDistributedExpense(input: NewDistributedExpense): Promise<void>
  dismissRecoveryNotice(): Promise<void>
  deleteEntry(id: EntryId): Promise<void>
  exportJson(): Promise<string>
  previewImport(json: string, mode: ImportMode): Promise<ImportPreview>
  importJson(json: string, mode: ImportMode): Promise<void>
  /** Saves the setting and applies it at once. */
  setRetention(mode: RetentionMode): Promise<RetentionReport>
}

export const FinanceContext = createContext<FinanceContextValue | null>(null)

export function useFinance(): FinanceContextValue {
  const value = useContext(FinanceContext)
  if (!value) throw new Error('useFinance must be used inside FinanceProvider')
  return value
}
