import type { ISODate, Period } from '../types/domain';

/** month is 1-12. Overflow rolls over, so day 0 = last day of the previous month. */
export const makeDate = (year: number, month: number, day: number): ISODate =>
  new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) as ISODate;

export function dateParts(date: ISODate): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return { year, month, day };
}

export function isISODate(value: unknown): value is ISODate {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const { year, month, day } = dateParts(value as ISODate);
  return makeDate(year, month, day) === value; // rejects 2027-02-30
}

export function addDays(date: ISODate, days: number): ISODate {
  const { year, month, day } = dateParts(date);
  return makeDate(year, month, day + days);
}

const dayNumber = (date: ISODate): number => {
  const { year, month, day } = dateParts(date);
  return Date.UTC(year, month - 1, day) / 86_400_000;
};

/** Days in [start, end], counting both ends. UTC math, so DST cannot skew it. */
export const daysInclusive = (start: ISODate, end: ISODate): number =>
  dayNumber(end) - dayNumber(start) + 1;

/** Local "today". toISOString() would return yesterday early in the day east of UTC. */
export const todayLocal = (now: Date = new Date()): ISODate =>
  makeDate(now.getFullYear(), now.getMonth() + 1, now.getDate());

export const monthKey = (date: ISODate): string => date.slice(0, 7);

export function inPeriod(date: ISODate, period: Period): boolean {
  const { year, month } = dateParts(date);
  return year === period.year && (period.month === undefined || month === period.month);
}
