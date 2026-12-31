import { parseBackup, validateData } from '../lib/backup';
import type { AppData, Subcategory, SubcategoryId } from '../types/domain';

export type ImportMode = 'merge' | 'replace';

export interface DataCounts {
  subcategories: number;
  entries: number;
}

export interface ImportPreview {
  mode: ImportMode;
  current: DataCounts;
  incoming: DataCounts;
  result: DataCounts;
  entriesAdded: number;
  entriesRemoved: number; // current entries that will disappear (replace only)
  entriesKeptLocal: number; // same id in both; the current copy wins (merge only)
}

export type ImportPlan =
  | { ok: true; next: AppData; preview: ImportPreview }
  | { ok: false; error: string };

const count = (d: AppData): DataCounts => ({
  subcategories: d.subcategories.length,
  entries: d.entries.length,
});

const nameKey = (s: Subcategory): string => `${s.category}:${s.name.trim().toLowerCase()}`;

type Merged = { ok: true; data: AppData } | { ok: false; error: string };

function merge(local: AppData, incoming: AppData): Merged {
  const byId = new Map(local.subcategories.map((s) => [s.id, s]));
  const byName = new Map(local.subcategories.map((s) => [nameKey(s), s.id]));
  const remap = new Map<SubcategoryId, SubcategoryId>();
  const newSubcategories: Subcategory[] = [];

  for (const sub of incoming.subcategories) {
    const same = byId.get(sub.id);
    if (same && same.category !== sub.category) {
      return { ok: false, error: 'A subcategory id has a different category. Use replace.' };
    }
    const target = same?.id ?? byName.get(nameKey(sub));
    if (target === undefined) newSubcategories.push(sub);
    remap.set(sub.id, target ?? sub.id);
  }
  const mapId = (id: SubcategoryId): SubcategoryId => remap.get(id) ?? id;

  const localIds = new Set(local.entries.map((e) => e.id));
  const entries = incoming.entries.map((e) => ({ ...e, subcategoryId: mapId(e.subcategoryId) }));
  const carry = Object.fromEntries(
    Object.entries(incoming.loanCarryForward).map(([id, cents]) => [mapId(id), cents]),
  ) as AppData['loanCarryForward'];

  // A carried-forward (purged) loan balance may already include entries from the other side.
  for (const id of new Set([...Object.keys(local.loanCarryForward), ...Object.keys(carry)])) {
    const localHas = id in local.loanCarryForward || local.entries.some((e) => e.subcategoryId === id);
    if (!localHas) continue;
    const addsEntries = entries.some((e) => e.subcategoryId === id && !localIds.has(e.id));
    const carryDiffers = id in carry && carry[id] !== local.loanCarryForward[id];
    if (carryDiffers || (id in local.loanCarryForward && addsEntries)) {
      return { ok: false, error: 'Merge could count purged loan history twice. Use replace.' };
    }
  }

  return {
    ok: true,
    data: {
      subcategories: [...local.subcategories, ...newSubcategories],
      entries: [...local.entries, ...entries.filter((e) => !localIds.has(e.id))],
      loanCarryForward: { ...carry, ...local.loanCarryForward },
      settings: local.settings,
    },
  };
}

/** Pure, so every adapter shares it. Import never changes this device's retention setting. */
export function planImport(current: AppData, json: string, mode: ImportMode): ImportPlan {
  const parsed = parseBackup(json);
  if (!parsed.ok) return parsed;
  const incoming = parsed.data;

  let next: AppData = { ...incoming, settings: current.settings };
  if (mode === 'merge') {
    const merged = merge(current, incoming);
    if (!merged.ok) return merged;
    const checked = validateData(merged.data);
    if (!checked.ok) return checked;
    next = checked.data;
  }

  const currentIds = new Set(current.entries.map((e) => e.id));
  const nextIds = new Set(next.entries.map((e) => e.id));
  return {
    ok: true,
    next,
    preview: {
      mode,
      current: count(current),
      incoming: count(incoming),
      result: count(next),
      entriesAdded: next.entries.filter((e) => !currentIds.has(e.id)).length,
      entriesRemoved: current.entries.filter((e) => !nextIds.has(e.id)).length,
      entriesKeptLocal: mode === 'merge'
        ? incoming.entries.filter((e) => currentIds.has(e.id)).length
        : 0,
    },
  };
}
