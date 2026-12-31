import { beforeEach, describe, expect, it } from 'vitest';
import { categoryTotal, recognizedPostings } from '../../lib/ledger';
import { loanBalance } from '../../lib/loans';
import { toCents } from '../../lib/money';
import type { ISODate, Subcategory } from '../../types/domain';
import { LocalStorageAdapter, RECOVERY_KEY, STORAGE_KEY } from '../LocalStorageAdapter';
import type { KeyValueStore } from '../LocalStorageAdapter';

const d = (s: string): ISODate => s as ISODate;

function memory(): KeyValueStore & { map: Map<string, string>; full: boolean } {
  const map = new Map<string, string>();
  return {
    map,
    full: false,
    getItem: (k) => map.get(k) ?? null,
    setItem(k, v) {
      if (this.full) throw new Error('QuotaExceededError');
      map.set(k, v);
    },
  };
}

let store: ReturnType<typeof memory>;
let db: LocalStorageAdapter;
let clock: Date;
beforeEach(() => {
  store = memory();
  clock = new Date(2027, 3, 1, 12);
  db = new LocalStorageAdapter({ store, now: () => clock });
});

const sub = (category: Subcategory['category'], name = category as string) =>
  db.createSubcategory({ category, name });

const spread = (subcategoryId: string) =>
  db.createDistributedExpense({
    subcategoryId, title: 'Rent', amountCents: toCents(60000),
    startDate: d('2027-01-25'), endDate: d('2027-03-25'),
  });

const loan = (subcategoryId: string, cents: number, date: string) =>
  db.createEntry({
    kind: 'loan.credit', subcategoryId, title: 'Loan', amountCents: toCents(cents), date: d(date),
  });

const spent = async () =>
  categoryTotal(recognizedPostings((await db.snapshot()).entries, d('2027-04-01')), 'expense');

describe('writes', () => {
  it('requires an existing subcategory of the right category', async () => {
    await expect(spread('nope')).rejects.toMatchObject({ code: 'SUBCATEGORY_MISSING' });
    const earning = await sub('earning');
    await expect(spread(earning.id)).rejects.toMatchObject({ code: 'SUBCATEGORY_MISSING' });
  });
  it('rejects bad amounts and duplicate names', async () => {
    const { id } = await sub('loan', 'Family');
    for (const cents of [0, -5, 1.5, NaN]) {
      await expect(db.createEntry({
        kind: 'loan.debit', subcategoryId: id, title: 'x',
        amountCents: cents as never, date: d('2027-01-01'),
      })).rejects.toMatchObject({ code: 'VALIDATION' });
    }
    await expect(sub('loan', ' family ')).rejects.toMatchObject({ code: 'DUPLICATE' });
  });
  it('keeps old data when storage is full', async () => {
    await sub('loan');
    store.full = true;
    await expect(sub('expense')).rejects.toMatchObject({ code: 'WRITE_FAILED' });
    expect(await db.listSubcategories()).toHaveLength(1);
  });
});

describe('reversal', () => {
  it('removes the parent and every allocation', async () => {
    const { parent, allocations } = await spread((await sub('expense')).id);
    expect(allocations.map((a) => a.amountCents)).toEqual([7000, 28000, 25000]);
    expect(await spent()).toBe(60000);
    const reversal = await db.deleteWithReversal(parent.id);
    expect(reversal.allocations).toHaveLength(3);
    expect(await spent()).toBe(0);
    expect(await db.listAllocations()).toEqual([]);
    expect(JSON.parse(store.map.get(STORAGE_KEY)!).allocations).toEqual([]);
    await expect(db.deleteWithReversal(parent.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('corruption', () => {
  it.each(['{oops', 'null', '{"schemaVersion":1,"data":{}}'])('quarantines %s', async (raw) => {
    store.map.set(STORAGE_KEY, raw);
    expect((await db.snapshot()).entries).toEqual([]);
    const key = store.map.get(RECOVERY_KEY)!;
    expect(store.map.get(key)).toBe(raw);
    await db.dismissRecoveryNotice();
    expect(await db.getRecoveryNotice()).toBeNull();
    expect(store.map.get(key)).toBe(raw);
  });
  it('leaves the original alone if it cannot be copied, or is newer', async () => {
    store.map.set(STORAGE_KEY, '{oops');
    store.full = true;
    await expect(db.snapshot()).rejects.toMatchObject({ code: 'WRITE_FAILED' });
    expect(store.map.get(STORAGE_KEY)).toBe('{oops');
    store.full = false;
    store.map.set(STORAGE_KEY, '{"schemaVersion":2}');
    await expect(db.snapshot()).rejects.toMatchObject({ code: 'UNSUPPORTED_VERSION' });
    expect(store.map.get(STORAGE_KEY)).toBe('{"schemaVersion":2}');
  });
});

describe('retention', () => {
  it('is off by default; delete mode keeps the loan balance', async () => {
    const { id } = await sub('loan');
    await loan(id, 9000, '2025-01-05');
    expect(await db.runRetention()).toMatchObject({ mode: 'off', archived: 0, deleted: 0 });
    expect(await db.listEntries({ windowAsOf: d('2027-04-01') })).toEqual([]);
    expect(await db.listEntries()).toHaveLength(1);
    await db.saveSettings({ retentionMode: 'archive' });
    expect(await db.runRetention()).toMatchObject({ archived: 1, deleted: 0 });
    await db.saveSettings({ retentionMode: 'delete' });
    expect(await db.runRetention()).toMatchObject({ archived: 0, deleted: 1 });
    expect(loanBalance(await db.snapshot())).toBe(9000);
  });
});

describe('backup and restore', () => {
  it('previews without writing, then replaces and merges', async () => {
    const { id } = await sub('expense');
    await spread(id);
    const backup = await db.exportJson();
    expect(JSON.parse(backup)).toMatchObject({ schemaVersion: 1, exportedAt: clock.toISOString() });

    store.map.clear();
    const before = await db.previewImport(backup, 'replace');
    expect(before).toMatchObject({ entriesAdded: 1, current: { entries: 0 } });
    expect(await db.listEntries()).toEqual([]);

    await db.importJson(backup, 'replace');
    expect(await spent()).toBe(60000);
    expect(await db.importJson(backup, 'merge')).toMatchObject({ entriesAdded: 0, entriesKeptLocal: 1 });
  });
  it('merges subcategories by name', async () => {
    await spread((await sub('expense', 'Housing')).id);
    const backup = await db.exportJson();
    store.map.clear();
    const local = await sub('expense', 'housing');
    await db.importJson(backup, 'merge');
    expect(await db.listSubcategories()).toHaveLength(1);
    expect((await db.listEntries())[0]?.subcategoryId).toBe(local.id);
  });
  it.each([
    ['negative amount', (f: any) => { f.data.entries[0].amountCents = -1; }],
    ['fractional cents', (f: any) => { f.data.entries[0].amountCents = 10.5; }],
    ['impossible date', (f: any) => { f.data.entries[0].endDate = '2027-02-30'; }],
    ['huge range', (f: any) => { f.data.entries[0].endDate = '9999-01-01'; }],
    ['orphan entry', (f: any) => { f.data.subcategories = []; }],
    ['wrong version', (f: any) => { f.schemaVersion = 9; }],
  ])('rejects %s and writes nothing', async (_label, damage) => {
    await spread((await sub('expense')).id);
    const file = JSON.parse(await db.exportJson());
    damage(file);
    const saved = store.map.get(STORAGE_KEY);
    await expect(db.importJson(JSON.stringify(file), 'replace')).rejects.toMatchObject({ code: 'VALIDATION' });
    expect(store.map.get(STORAGE_KEY)).toBe(saved);
  });
  it('never turns on deletion from a file', async () => {
    await db.saveSettings({ retentionMode: 'delete' });
    const backup = await db.exportJson();
    await db.saveSettings({ retentionMode: 'off' });
    await db.importJson(backup, 'replace');
    expect((await db.getSettings()).retentionMode).toBe('off');
  });
  it('blocks a merge that would double count purged loans', async () => {
    const { id } = await sub('loan');
    await loan(id, 9000, '2025-01-05');
    const beforePurge = await db.exportJson();
    await db.saveSettings({ retentionMode: 'delete' });
    await db.runRetention();
    await expect(db.importJson(beforePurge, 'merge')).rejects.toMatchObject({ code: 'VALIDATION' });
    expect(loanBalance(await db.snapshot())).toBe(9000);
  });
});
