import type { AppData, Entry, ISODate, ISODateTime } from '../types/domain';
import { addDays, dateParts, makeDate } from './dates';
import { loanDelta } from './loans';
import { toCents } from './money';

export const WINDOW_DAYS = 365;

/** First day of the inclusive 365-day window ending on asOf. */
export const windowStart = (asOf: ISODate): ISODate => addDays(asOf, -(WINDOW_DAYS - 1));

/** A distributed expense stays live until its endDate. */
export const lastDate = (entry: Entry): ISODate =>
  entry.kind === 'expense.distributed' ? entry.endDate : entry.date;

/** Rolling 365-day view filter. Non-destructive; future-dated entries stay visible. */
export const isInRollingWindow = (entry: Entry, asOf: ISODate): boolean =>
  lastDate(entry) >= windowStart(asOf);

/** Never prune the current year: on 31 Dec of a leap year the window starts 2 Jan. */
export function pruneCutoff(asOf: ISODate): ISODate {
  const jan1 = makeDate(dateParts(asOf).year, 1, 1);
  const start = windowStart(asOf);
  return start < jan1 ? start : jan1;
}

/**
 * Opt-in pruning (settings.retentionMode). Persist the result with adapter.replaceAll.
 *  off     -> unchanged; the 365-day window only filters the log view
 *  archive -> stamps archivedAt; nothing is lost
 *  delete  -> permanently removes entries; loan net moves to loanCarryForward
 */
export function applyRetention(data: AppData, asOf: ISODate, now: ISODateTime): AppData {
  const mode = data.settings.retentionMode;
  if (mode === 'off') return data;

  const cutoff = pruneCutoff(asOf);
  const expired = (entry: Entry): boolean => lastDate(entry) < cutoff;

  if (mode === 'archive') {
    const entries = data.entries.map((e) =>
      e.archivedAt === null && expired(e) ? { ...e, archivedAt: now } : e,
    );
    return { ...data, entries };
  }

  const loanCarryForward = { ...data.loanCarryForward };
  for (const entry of data.entries.filter(expired)) {
    const delta = loanDelta(entry);
    if (delta !== 0) {
      const id = entry.subcategoryId;
      loanCarryForward[id] = toCents((loanCarryForward[id] ?? 0) + delta);
    }
  }
  return { ...data, loanCarryForward, entries: data.entries.filter((e) => !expired(e)) };
}
