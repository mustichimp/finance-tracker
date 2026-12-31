import type { Category } from '../types/domain'

export interface LogLinkOptions {
  period?: string
  subcategoryIds?: readonly string[]
}

/** Every drill-down goes to the same log screen, pre-filtered through the URL. */
export function logPath(category: Category, { period, subcategoryIds }: LogLinkOptions = {}): string {
  const query = new URLSearchParams()
  if (period) query.set('p', period)
  if (subcategoryIds?.length) query.set('sub', subcategoryIds.join(','))
  const text = query.toString()
  return `/view/${category}${text ? `?${text}` : ''}`
}
