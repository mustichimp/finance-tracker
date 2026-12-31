/** Pure helpers for the View Data screens. */
import type { AppData, FlowCategory, ISODate, Period, Posting, SubcategoryId, Cents } from '../types/domain'
import { dateParts, makeDate, monthKey } from './dates'
import { formatMonth } from './format'
import { recognizedPostings } from './ledger'
import { loanBalance } from './loans'
import { lastDate, pruneCutoff } from './retention'

/** "2026" or "2026-03". */
export function parsePeriod(value: string | null): Period | null {
  const match = /^(\d{4})(?:-(\d{2}))?$/.exec(value ?? '')
  if (!match) return null
  const year = Number(match[1])
  if (match[2] === undefined) return { year }
  const month = Number(match[2])
  return month >= 1 && month <= 12 ? { year, month } : null
}

export const periodParam = ({ year, month }: Period): string =>
  month ? `${year}-${String(month).padStart(2, '0')}` : String(year)

export const periodLabel = ({ year, month }: Period): string =>
  month ? formatMonth(makeDate(year, month, 1)) : String(year)

export const periodEnd = ({ year, month }: Period): ISODate => makeDate(year, (month ?? 12) + 1, 0)

/** Balance at the end of a past period; the live balance for the current or a future one. */
export function balanceForPeriod(
  data: AppData,
  period: Period,
  today: ISODate,
  subcategoryIds?: readonly SubcategoryId[],
): Cents {
  const end = periodEnd(period)
  return loanBalance(data, {
    ...(end < today && { upTo: end }),
    ...(subcategoryIds && { subcategoryIds }),
  })
}

/** Newest first, always including the current year. */
export function availableYears(data: AppData, today: ISODate): number[] {
  const years = new Set([dateParts(today).year])
  for (const p of recognizedPostings(data.entries, today)) years.add(dateParts(p.date).year)
  return [...years].sort((a, b) => b - a)
}

/** 'YYYY-MM' keys that have data, newest first. */
export const monthsWithData = (postings: readonly Posting[]): string[] =>
  [...new Set(postings.map((p) => monthKey(p.date)))].sort().reverse()

export const flowPostings = (postings: readonly Posting[], category: FlowCategory): Posting[] =>
  postings.filter((p) => p.category === category)

/**
 * Colour slot per slice, following the subcategory rather than its rank in the current
 * view: the yearly top five keep their slot when the chart switches to one month.
 */
export function colorSlots(
  keys: readonly string[],
  yearlyRanking: readonly string[],
  slots = 5,
): number[] {
  const preferred = keys.map((key) => {
    const rank = yearlyRanking.indexOf(key)
    return rank >= 0 && rank < slots ? rank : null
  })
  const used = new Set(preferred)
  let next = 0
  return preferred.map((slot) => {
    if (slot !== null) return slot
    while (used.has(next)) next++
    used.add(next)
    return next
  })
}

/** How many entries the retention setting would archive or delete right now. */
export function expiredCount(data: AppData, today: ISODate, mode: 'archive' | 'delete'): number {
  const cutoff = pruneCutoff(today)
  return data.entries.filter(
    (e) => lastDate(e) < cutoff && (mode === 'delete' || e.archivedAt === null),
  ).length
}
