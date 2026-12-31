import { CATEGORIES } from '../types/domain'
import type { Category, DatedEntry } from '../types/domain'

export type ModeId = 'quick' | 'distributed' | 'entry' | 'debit' | 'credit'

export type Mode =
  | { id: ModeId; label: string; hint: string; kind: DatedEntry['kind'] }
  | { id: ModeId; label: string; hint: string; kind: 'expense.distributed' }

export interface CategoryUi {
  title: string
  noun: string
  bar: string // full class names so Tailwind can find them
  text: string
  modes: readonly [Mode, ...Mode[]]
}

export const CATEGORY_UI: Record<Category, CategoryUi> = {
  expense: {
    title: 'Expenses', noun: 'expense', bar: 'border-l-expense', text: 'text-expense',
    modes: [
      { id: 'quick', label: 'Quick', hint: 'Paid on one date', kind: 'expense.quick' },
      { id: 'distributed', label: 'Distributed', hint: 'Spread over days', kind: 'expense.distributed' },
    ],
  },
  earning: {
    title: 'Earnings', noun: 'earning', bar: 'border-l-earning', text: 'text-earning',
    modes: [{ id: 'entry', label: 'Entry', hint: 'Money received', kind: 'earning' }],
  },
  loan: {
    title: 'Loans', noun: 'loan', bar: 'border-l-loan', text: 'text-loan',
    modes: [
      { id: 'debit', label: 'Debit', hint: 'Lowers the balance', kind: 'loan.debit' },
      { id: 'credit', label: 'Credit', hint: 'Raises the balance', kind: 'loan.credit' },
    ],
  },
}

export const isCategory = (value: string | undefined): value is Category =>
  CATEGORIES.includes(value as Category)

export const subcategoryPath = (category: Category): string => `/record/${category}/subcategory`
export const modePath = (category: Category, mode: ModeId): string => `/record/${category}/${mode}`
