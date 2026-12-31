import type { ISODate } from '../types/domain'
import { MAX_DISTRIBUTION_MONTHS } from './backup'
import { dateParts, isISODate } from './dates'
import { parseAmount } from './money'

export const MIN_DATE = '2000-01-01'
export const MAX_DATE = '2100-12-31'
export const TITLE_MAX = 80
export const NAME_MAX = 40

export const amountError = (input: string): string | null =>
  parseAmount(input) !== null
    ? null
    : 'Enter an amount above 0, with up to 2 decimals (for example 1250.50).'

export const titleError = (input: string): string | null =>
  input.trim() ? null : 'Enter a title.'

export const dateError = (input: string): string | null =>
  isISODate(input) && input >= MIN_DATE && input <= MAX_DATE
    ? null
    : 'Choose a date between 2000 and 2100.'

/** For an end date that is already valid on its own. */
export function rangeError(start: ISODate, end: ISODate): string | null {
  if (end < start) return 'End date must be on or after the start date.'
  const from = dateParts(start)
  const to = dateParts(end)
  const months = (to.year - from.year) * 12 + to.month - from.month + 1
  return months > MAX_DISTRIBUTION_MONTHS
    ? `Choose a range of ${MAX_DISTRIBUTION_MONTHS} months or less.`
    : null
}

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Something went wrong. Try again.'
