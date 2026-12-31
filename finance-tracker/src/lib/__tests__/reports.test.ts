import { describe, expect, it } from 'vitest'
import { EMPTY_DATA } from '../../types/domain'
import type { AppData, ISODate } from '../../types/domain'
import { toCents } from '../money'
import { balanceForPeriod, colorSlots, expiredCount, parsePeriod, periodEnd, periodParam } from '../reports'

const d = (s: string) => s as ISODate
const base = { title: 't', createdAt: 'x', archivedAt: null, subcategoryId: 'l' }
const data: AppData = {
  ...EMPTY_DATA,
  entries: [
    { ...base, id: '1', kind: 'loan.credit', amountCents: toCents(9000), date: d('2025-03-10') },
    { ...base, id: '2', kind: 'loan.debit', amountCents: toCents(4000), date: d('2026-06-01') },
    { ...base, id: '3', kind: 'loan.credit', amountCents: toCents(100), date: d('2027-01-05') },
  ],
}

describe('reports', () => {
  it('round-trips periods and rejects bad ones', () => {
    for (const value of ['2026', '2026-03']) expect(periodParam(parsePeriod(value)!)).toBe(value)
    for (const bad of [null, '', '26', '2026-13', '2026-3']) expect(parsePeriod(bad)).toBeNull()
    expect(periodEnd({ year: 2028, month: 2 })).toBe('2028-02-29')
    expect(periodEnd({ year: 2026 })).toBe('2026-12-31')
  })
  it('shows the live loan balance for the current period and history for past ones', () => {
    const today = d('2026-12-27')
    expect(balanceForPeriod(data, { year: 2025 }, today)).toBe(9000)
    expect(balanceForPeriod(data, { year: 2026 }, today)).toBe(5100) // same as Home
  })
  it('keeps a subcategory on its yearly colour', () => {
    expect(colorSlots(['c', 'x', 'a'], ['a', 'b', 'c'])).toEqual([2, 1, 0])
  })
  it('counts what retention would touch', () => {
    expect(expiredCount(data, d('2026-12-27'), 'delete')).toBe(1)
    expect(expiredCount(data, d('2025-12-27'), 'archive')).toBe(0)
  })
})
