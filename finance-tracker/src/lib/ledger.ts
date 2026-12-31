import type {
  AppData, Category, Cents, Entry, EntryId, EntryKind, FlowCategory,
  ISODate, LedgerFilter, LogRow, Posting, SubcategoryId,
} from '../types/domain';
import { allocate } from './allocation';
import { inPeriod, monthKey } from './dates';
import { sumCents, toCents } from './money';
import { lastDate, windowStart } from './retention';

const CATEGORY_OF: Record<EntryKind, Category> = {
  'expense.quick': 'expense',
  'expense.distributed': 'expense',
  earning: 'earning',
  'loan.debit': 'loan',
  'loan.credit': 'loan',
};

export const categoryOf = (kind: EntryKind): Category => CATEGORY_OF[kind];

export function toPostings(entry: Entry): Posting[] {
  const base = {
    entryId: entry.id,
    subcategoryId: entry.subcategoryId,
    category: categoryOf(entry.kind),
    kind: entry.kind,
  };
  if (entry.kind === 'expense.distributed') {
    return allocate(entry.amountCents, entry.startDate, entry.endDate)
      .map(({ date, amountCents }) => ({ ...base, date, amountCents }));
  }
  return [{ ...base, date: entry.date, amountCents: entry.amountCents }];
}

/** A distributed share counts from the first day of its month. */
const isRecognized = (p: Posting, asOf: ISODate): boolean =>
  p.kind !== 'expense.distributed' || monthKey(p.date) <= monthKey(asOf);

export const recognizedPostings = (entries: readonly Entry[], asOf: ISODate): Posting[] =>
  entries.flatMap(toPostings).filter((p) => isRecognized(p, asOf));

const matches = (p: Posting, category: FlowCategory, filter: LedgerFilter): boolean =>
  p.category === category &&
  (!filter.period || inPeriod(p.date, filter.period)) &&
  (!filter.subcategoryIds || filter.subcategoryIds.includes(p.subcategoryId));

export const categoryTotal = (
  postings: readonly Posting[],
  category: FlowCategory,
  filter: LedgerFilter = {},
): Cents =>
  sumCents(postings.filter((p) => matches(p, category, filter)).map((p) => p.amountCents));

export function subcategoryTotals(
  postings: readonly Posting[],
  category: FlowCategory,
  filter: LedgerFilter = {},
): Map<SubcategoryId, Cents> {
  const totals = new Map<SubcategoryId, Cents>();
  for (const p of postings) {
    if (!matches(p, category, filter)) continue;
    totals.set(p.subcategoryId, toCents((totals.get(p.subcategoryId) ?? 0) + p.amountCents));
  }
  return totals;
}

/** 12 values, January first. */
export const monthlyTotals = (
  postings: readonly Posting[],
  category: FlowCategory,
  year: number,
  subcategoryIds?: readonly SubcategoryId[],
): Cents[] =>
  Array.from({ length: 12 }, (_, i) =>
    categoryTotal(postings, category, {
      period: { year, month: i + 1 },
      ...(subcategoryIds && { subcategoryIds }),
    }),
  );

/**
 * view 'history':   log screens (365-day window, archived hidden)
 * view 'drilldown': chart clicks (all data, so rows add up to the chart)
 */
export function logRows(
  data: AppData,
  category: Category,
  asOf: ISODate,
  filter: LedgerFilter = {},
  view: 'history' | 'drilldown' = 'history',
): LogRow[] {
  const cutoff = windowStart(asOf);
  const { period, subcategoryIds } = filter;

  return data.entries
    .filter((e) =>
      categoryOf(e.kind) === category &&
      (!subcategoryIds || subcategoryIds.includes(e.subcategoryId)) &&
      (view === 'drilldown' || (e.archivedAt === null && lastDate(e) >= cutoff)),
    )
    .flatMap((entry): LogRow[] => {
      const date = entry.kind === 'expense.distributed' ? entry.startDate : entry.date;
      const allocations = entry.kind === 'expense.distributed'
        ? allocate(entry.amountCents, entry.startDate, entry.endDate)
        : [];
      if (!period) return [{ entry, date, allocations, scopedCents: entry.amountCents }];
      const hits = recognizedPostings([entry], asOf).filter((p) => inPeriod(p.date, period));
      if (hits.length === 0) return [];
      return [{ entry, date, allocations, scopedCents: sumCents(hits.map((p) => p.amountCents)) }];
    })
    .sort((a, b) =>
      b.date.localeCompare(a.date) || b.entry.createdAt.localeCompare(a.entry.createdAt),
    );
}

/** Totals are derived, so removing the entry reverses every share and recalculates all sums. */
export const deleteEntry = (data: AppData, id: EntryId): AppData => ({
  ...data,
  entries: data.entries.filter((e) => e.id !== id),
});
