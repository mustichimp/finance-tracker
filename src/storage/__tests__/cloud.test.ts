import { describe, expect, it } from 'vitest';
import { readSupabaseConfig } from '../../auth/config';
import { parseAmount } from '../../lib/money';
import type { ISODate } from '../../types/domain';
import { SupabaseAdapter } from '../SupabaseAdapter';
import type { DocumentStore } from '../SupabaseAdapter';

/** One account's row, with the same compare-and-swap rule as the database. */
function fakeRow() {
  let row: { document: unknown; version: number } | null = null;
  const store: DocumentStore = {
    read: async () => structuredClone(row),
    write: async (document, expected) => {
      if ((row?.version ?? null) !== expected) return false;
      row = { document: structuredClone(document), version: (expected ?? 0) + 1 };
      return true;
    },
  };
  return { store, get: () => row, set: (value: typeof row) => { row = value; } };
}

const expense = (subcategoryId: string, title: string) => ({
  kind: 'expense.quick' as const, subcategoryId, title,
  amountCents: parseAmount('10')!, date: '2026-05-01' as ISODate,
});

describe('SupabaseAdapter', () => {
  it('starts empty and shares saves between two devices', async () => {
    const row = fakeRow();
    const phone = new SupabaseAdapter(row.store);
    const laptop = new SupabaseAdapter(row.store);
    expect((await laptop.snapshot()).entries).toEqual([]);

    const sub = await phone.createSubcategory({ category: 'expense', name: 'Food' });
    await phone.createEntry(expense(sub.id, 'from phone'));
    expect((await laptop.snapshot()).entries.map((e) => e.title)).toEqual(['from phone']);
  });

  it('keeps both entries when two devices save at the same moment', async () => {
    const row = fakeRow();
    const phone = new SupabaseAdapter(row.store);
    const laptop = new SupabaseAdapter(row.store);
    const sub = await phone.createSubcategory({ category: 'expense', name: 'Food' });

    await Promise.all([
      phone.createEntry(expense(sub.id, 'phone')),
      laptop.createEntry(expense(sub.id, 'laptop')),
    ]);
    const titles = (await phone.snapshot()).entries.map((e) => e.title).sort();
    expect(titles).toEqual(['laptop', 'phone']);
    expect(row.get()?.version).toBe(3);
  });

  it('gives up with an error instead of claiming a save that never happened', async () => {
    const row = fakeRow();
    const adapter = new SupabaseAdapter({ read: row.store.read, write: async () => false });
    await expect(adapter.createSubcategory({ category: 'expense', name: 'Food' }))
      .rejects.toMatchObject({ code: 'WRITE_FAILED' });
  });

  it('never overwrites account data it cannot read', async () => {
    const row = fakeRow();
    const adapter = new SupabaseAdapter(row.store);
    for (const document of [{ schemaVersion: 1, data: 'junk' }, { schemaVersion: 2, data: {} }]) {
      row.set({ document, version: 7 });
      await expect(adapter.createSubcategory({ category: 'expense', name: 'Food' })).rejects.toThrow();
      expect(row.get()).toEqual({ document, version: 7 });
    }
  });
});

describe('readSupabaseConfig', () => {
  const env = (url: string, key: string) =>
    ({ VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key }) as ImportMetaEnv;

  it('is off unless both values are set', () => {
    expect(readSupabaseConfig(env('', ''))).toBeNull();
    expect(readSupabaseConfig(env('https://x.supabase.co', ''))).toBeNull();
  });

  it('accepts a URL pasted with a path', () => {
    expect(readSupabaseConfig(env(' https://x.supabase.co/rest/v1/ ', 'sb_publishable_1')))
      .toEqual({ url: 'https://x.supabase.co', anonKey: 'sb_publishable_1' });
  });
});
