import { CATEGORIES } from '../types/domain';
import type {
  AppData, BackupFile, Category, Entry, ISODate, RetentionMode, Subcategory,
} from '../types/domain';
import { dateParts, isISODate, todayLocal } from './dates';
import { categoryOf } from './ledger';

export type RestoreResult = { ok: true; data: AppData } | { ok: false; error: string };

export function exportBackup(data: AppData, now: Date = new Date()): string {
  const file: BackupFile = {
    app: 'finance-tracker',
    schemaVersion: 1,
    exportedAt: now.toISOString(),
    data,
  };
  return JSON.stringify(file, null, 2);
}

const RETENTION_MODES: readonly RetentionMode[] = ['off', 'archive', 'delete'];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const isInt = (v: unknown): v is number => Number.isSafeInteger(v);

const isSubcategory = (v: unknown): v is Subcategory =>
  isObj(v) && isText(v.id) && isText(v.name) && isText(v.createdAt) &&
  CATEGORIES.includes(v.category as Category);

function isEntry(v: unknown): v is Entry {
  if (!isObj(v) || !isText(v.id) || !isText(v.subcategoryId)) return false;
  if (!isText(v.title) || !isText(v.createdAt)) return false;
  if (!isInt(v.amountCents) || v.amountCents <= 0) return false;
  if (v.archivedAt !== null && !isText(v.archivedAt)) return false;
  switch (v.kind) {
    case 'expense.distributed':
      return isISODate(v.startDate) && isISODate(v.endDate) && v.startDate <= v.endDate;
    case 'expense.quick':
    case 'earning':
    case 'loan.debit':
    case 'loan.credit':
      return isISODate(v.date);
    default:
      return false;
  }
}

export const MAX_DISTRIBUTION_MONTHS = 600;

const unique = (values: readonly string[]): boolean => new Set(values).size === values.length;

const monthSpan = (start: ISODate, end: ISODate): number =>
  (dateParts(end).year - dateParts(start).year) * 12 +
  dateParts(end).month - dateParts(start).month + 1;

/** Copy known fields only, so unknown keys never reach storage. */
function cleanEntry(e: Entry): Entry {
  const { id, subcategoryId, title, amountCents, createdAt, archivedAt } = e;
  const base = { id, subcategoryId, title, amountCents, createdAt, archivedAt };
  return e.kind === 'expense.distributed'
    ? { ...base, kind: e.kind, startDate: e.startDate, endDate: e.endDate }
    : { ...base, kind: e.kind, date: e.date };
}

/** The single rule set for stored data, imports and every write. */
export function validateData(data: unknown): RestoreResult {
  const fail = (error: string): RestoreResult => ({ ok: false, error });
  if (!isObj(data)) return fail('Missing data.');
  const { subcategories, entries, loanCarryForward, settings } = data;

  if (!Array.isArray(subcategories) || !subcategories.every(isSubcategory)) {
    return fail('Invalid subcategory.');
  }
  if (!Array.isArray(entries) || !entries.every(isEntry)) {
    return fail('Invalid entry (amounts must be positive integer cents, dates real).');
  }
  if (!isObj(loanCarryForward) || !Object.values(loanCarryForward).every(isInt)) {
    return fail('Invalid loan carry-forward.'); // signed: negative is allowed here only
  }
  if (!isObj(settings) || !RETENTION_MODES.includes(settings.retentionMode as RetentionMode)) {
    return fail('Invalid settings.');
  }
  if (!unique(subcategories.map((s) => s.id)) || !unique(entries.map((e) => e.id))) {
    return fail('Duplicate ids.');
  }
  if (!unique(subcategories.map((s) => `${s.category}:${s.name.trim().toLowerCase()}`))) {
    return fail('Duplicate subcategory names.');
  }
  if (entries.some((e) => e.kind === 'expense.distributed' &&
      monthSpan(e.startDate, e.endDate) > MAX_DISTRIBUTION_MONTHS)) {
    return fail('Distributed expense spans too many months.');
  }

  const categories = new Map(subcategories.map((s) => [s.id, s.category]));
  const linked =
    entries.every((e) => categories.get(e.subcategoryId) === categoryOf(e.kind)) &&
    Object.keys(loanCarryForward).every((id) => categories.get(id) === 'loan');
  if (!linked) return fail('An item points to a missing or mismatched subcategory.');

  return {
    ok: true,
    data: {
      subcategories: subcategories.map(({ id, category, name, createdAt }) =>
        ({ id, category, name, createdAt })),
      entries: entries.map(cleanEntry),
      loanCarryForward: { ...loanCarryForward } as AppData['loanCarryForward'],
      settings: { retentionMode: settings.retentionMode as RetentionMode },
    },
  };
}

/** Validates the whole file before anything is overwritten. */
export function parseBackup(json: string): RestoreResult {
  const fail = (error: string): RestoreResult => ({ ok: false, error });
  let file: unknown;
  try {
    file = JSON.parse(json);
  } catch {
    return fail('File is not valid JSON.');
  }
  if (!isObj(file) || file.app !== 'finance-tracker') return fail('Not a Finance Tracker backup.');
  if (file.schemaVersion !== 1) return fail('Unsupported backup version.');
  return validateData(file.data);
}

// Browser I/O
export function downloadBackup(json: string): void {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const link = Object.assign(document.createElement('a'), {
    href: url,
    download: `finance-tracker-${todayLocal()}.json`,
  })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
