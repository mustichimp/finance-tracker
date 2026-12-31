import type { Allocation, Cents, ISODate } from '../types/domain';
import { dateParts, daysInclusive, makeDate } from './dates';
import { toCents } from './money';

/**
 * Daily proration over [start, end], grouped by calendar month.
 * Each month gets floor(total * days / totalDays). Leftover cents go one each to the
 * largest fractional remainders (ties: earliest month), so the sum equals total.
 */
export function allocate(total: Cents, start: ISODate, end: ISODate): Allocation[] {
  if (end < start) throw new RangeError('endDate must be on or after startDate');
  const from = dateParts(start);
  const to = dateParts(end);
  const monthCount = (to.year - from.year) * 12 + (to.month - from.month) + 1;
  const totalDays = BigInt(daysInclusive(start, end));

  const months = Array.from({ length: monthCount }, (_, i) => {
    const first = i === 0 ? start : makeDate(from.year, from.month + i, 1);
    const monthEnd = makeDate(from.year, from.month + i + 1, 0);
    const days = daysInclusive(first, monthEnd < end ? monthEnd : end);
    const exact = BigInt(total) * BigInt(days); // BigInt: no precision loss
    return { date: first, days, floor: Number(exact / totalDays), remainder: Number(exact % totalDays) };
  });

  const leftover = total - months.reduce((sum, m) => sum + m.floor, 0);
  const bumped = new Set(
    [...months].sort((a, b) => b.remainder - a.remainder || a.date.localeCompare(b.date))
      .slice(0, leftover),
  );
  return months.map((m) => ({
    date: m.date,
    days: m.days,
    amountCents: toCents(m.floor + (bumped.has(m) ? 1 : 0)),
  }));
}
