import { makeDate } from '../../lib/dates'
import { formatMonth } from '../../lib/format'

export const monthOptions = (year: number) =>
  Array.from({ length: 12 }, (_, i) => (
    <option key={i + 1} value={i + 1}>{formatMonth(makeDate(year, i + 1, 1))}</option>
  ))
