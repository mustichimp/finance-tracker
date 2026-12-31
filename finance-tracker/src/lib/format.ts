import type { ISODate } from '../types/domain'
import { dateParts } from './dates'

const utc = (date: ISODate): Date => {
  const { year, month, day } = dateParts(date)
  return new Date(Date.UTC(year, month - 1, day))
}

const monthFormat = new Intl.DateTimeFormat('en-GB', {
  month: 'short', year: 'numeric', timeZone: 'UTC',
})
const dayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
})

export const formatMonth = (date: ISODate): string => monthFormat.format(utc(date))
export const formatDate = (date: ISODate): string => dayFormat.format(utc(date))
