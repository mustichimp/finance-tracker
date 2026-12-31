import { describe, expect, it } from 'vitest';
import { EMPTY_DATA } from '../../types/domain';
import type { AppData, Entry, ISODate } from '../../types/domain';
import { allocate } from '../allocation';
import { exportBackup, parseBackup } from '../backup';
import { OTHER_KEY, topWithOther } from '../charts';
import { isISODate, todayLocal } from '../dates';
import { categoryTotal, deleteEntry, logRows, recognizedPostings } from '../ledger';
import { loanBalance } from '../loans';
import { formatCents, parseAmount, sumCents, toCents } from '../money';
import { applyRetention, pruneCutoff, windowStart } from '../retention';

const d = (s: string): ISODate => s as ISODate;
const base = { title: 't', createdAt: '2026-01-01T00:00:00Z', archivedAt: null };
const loan = (id: string, kind: 'loan.credit' | 'loan.debit', cents: number, date: string): Entry =>
  ({ ...base, id, subcategoryId: 'l', kind, amountCents: toCents(cents), date: d(date) });
const spread: Entry = {
  ...base, id: 'x', subcategoryId: 'e', kind: 'expense.distributed',
  amountCents: toCents(10000), startDate: d('2027-01-15'), endDate: d('2027-03-10'),
};
const data: AppData = {
  ...EMPTY_DATA,
  subcategories: [
    { id: 'e', category: 'expense', name: 'Housing', createdAt: base.createdAt },
    { id: 'l', category: 'loan', name: 'Family', createdAt: base.createdAt },
  ],
  entries: [spread, loan('c', 'loan.credit', 9000, '2025-01-05'), loan('p', 'loan.debit', 4000, '2027-02-01')],
};

describe('money', () => {
  it('parses to cents and formats 2dp', () => {
    expect(parseAmount('50')).toBe(5000);
    expect(formatCents(5000)).toBe('50.00');
    expect(parseAmount('1,234.5')).toBe(123450);
    expect(parseAmount('0.29')).toBe(29);
    for (const bad of ['', '0', '-2', '1,5', '1.234', 'abc', '1e3']) expect(parseAmount(bad)).toBeNull();
  });
});

describe('dates and allocation', () => {
  const split = (cents: number, start: string, end: string) =>
    allocate(toCents(cents), d(start), d(end)).map((m) => [m.days, m.amountCents]);

  it('prorates $600 by day, Jan 25 to Mar 25 (60 days)', () => {
    expect(split(60000, '2027-01-25', '2027-03-25')).toEqual([[7, 7000], [28, 28000], [25, 25000]]);
  });
  it('counts Feb 29 in a leap year', () => {
    expect(split(61000, '2028-01-25', '2028-03-25')).toEqual([[7, 7000], [29, 29000], [25, 25000]]);
  });
  it('places leftover cents deterministically and never loses one', () => {
    expect(split(10000, '2027-01-31', '2027-03-01')).toEqual([[1, 334], [28, 9333], [1, 333]]);
    expect(() => split(1, '2027-02-02', '2027-02-01')).toThrow(RangeError);
    for (let total = 1; total <= 500; total++) {
      const parts = allocate(toCents(total), d('2026-11-17'), d('2027-07-03'));
      expect(sumCents(parts.map((m) => m.amountCents))).toBe(total);
    }
  });
  it('validates dates and uses the local day', () => {
    expect(isISODate('2027-02-30')).toBe(false);
    expect(todayLocal(new Date(2026, 11, 27, 0, 30))).toBe('2026-12-27');
  });
});

describe('ledger', () => {
  it('recognizes shares by month and reverses fully on delete', () => {
    const year = { period: { year: 2027 } };
    expect(categoryTotal(recognizedPostings(data.entries, d('2027-02-01')), 'expense', year)).toBe(8182);
    const after = deleteEntry(data, 'x');
    expect(categoryTotal(recognizedPostings(after.entries, d('2027-12-31')), 'expense', year)).toBe(0);
  });
  it('shows a month from its 1st and links shares to the parent', () => {
    const feb = { period: { year: 2027, month: 2 } };
    const total = (asOf: string) =>
      categoryTotal(recognizedPostings(data.entries, d(asOf)), 'expense', feb);
    expect(total('2027-01-31')).toBe(0);
    expect(total('2027-02-01')).toBe(5091);
    const [row] = logRows(data, 'expense', d('2027-02-01'), feb);
    expect(row?.entry.id).toBe('x');
    expect(row?.allocations.map((m) => m.amountCents)).toEqual([3091, 5091, 1818]);
  });
  it('scopes log rows to the filtered month and window', () => {
    const rows = logRows(data, 'expense', d('2027-04-01'), { period: { year: 2027, month: 2 } });
    expect(rows.map((r) => r.scopedCents)).toEqual([5091]);
    expect(logRows(data, 'loan', d('2027-04-01')).map((r) => r.entry.id)).toEqual(['p']);
    expect(logRows(data, 'loan', d('2027-04-01'), {}, 'drilldown')).toHaveLength(2);
  });
  it('credit raises and debit lowers the loan', () => {
    expect(loanBalance(data)).toBe(5000);
    expect(loanBalance(data, { upTo: d('2026-12-31') })).toBe(9000);
  });
});

describe('retention', () => {
  it('keeps the current year, even in a leap year', () => {
    expect(windowStart(d('2028-12-31'))).toBe('2028-01-02');
    expect(pruneCutoff(d('2028-12-31'))).toBe('2028-01-01');
  });
  it('delete mode preserves the loan balance; archive keeps rows', () => {
    const run = (retentionMode: 'archive' | 'delete') =>
      applyRetention({ ...data, settings: { retentionMode } }, d('2027-04-01'), 'now');
    expect(run('delete').entries).toHaveLength(2);
    expect(loanBalance(run('delete'))).toBe(5000);
    expect(run('archive').entries).toHaveLength(3);
    expect(applyRetention(data, d('2027-04-01'), 'now')).toBe(data);
  });
});

describe('charts and backup', () => {
  it('groups beyond the top five', () => {
    const totals = new Map([1, 2, 3, 4, 5, 6, 7].map((n) => [`s${n}`, toCents(n * 100)]));
    const slices = topWithOther(totals, []);
    expect(slices).toHaveLength(6);
    expect(slices[5]).toMatchObject({ key: OTHER_KEY, valueCents: 300 });
  });
  it('round-trips and rejects bad files', () => {
    expect(parseBackup(exportBackup(data))).toEqual({ ok: true, data });
    expect(parseBackup('nope').ok).toBe(false);
    expect(parseBackup(exportBackup({ ...data, subcategories: [] })).ok).toBe(false);
  });
});
