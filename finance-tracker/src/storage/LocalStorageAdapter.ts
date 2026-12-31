import { exportBackup, validateData } from '../lib/backup';
import { isISODate, todayLocal } from '../lib/dates';
import { categoryOf, deleteEntry } from '../lib/ledger';
import { applyRetention, isInRollingWindow } from '../lib/retention';
import { isNameAvailable } from '../lib/subcategories';
import { EMPTY_DATA } from '../types/domain';
import type {
  AppData, Category, DatedEntry, DistributedExpense, Entry, EntryId, Settings, Subcategory,
} from '../types/domain';
import { allocationsFor } from './allocations';
import { newId } from './id';
import { planImport } from './importPlan';
import type { ImportMode, ImportPreview } from './importPlan';
import { StorageError } from './StorageAdapter';
import type {
  DistributedRecord, EntryQuery, NewDatedEntry, NewDistributedExpense, NewSubcategory,
  RetentionReport, Reversal, StorageAdapter, StoredAllocation,
} from './StorageAdapter';

export const STORAGE_KEY = 'fin_tracker_v1';
export const RECOVERY_KEY = `${STORAGE_KEY}_recovery`;
const SCHEMA_VERSION = 1;

/** JSON stored under STORAGE_KEY. */
export interface StoredDocument {
  schemaVersion: typeof SCHEMA_VERSION;
  data: AppData;
  allocations: StoredAllocation[]; // regenerated from data on every write
}

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

export interface AdapterOptions {
  store?: KeyValueStore;
  now?: () => Date;
  createId?: () => string;
}

export class LocalStorageAdapter implements StorageAdapter {
  private readonly store: KeyValueStore;
  private readonly now: () => Date;
  private readonly createId: () => string;

  constructor(options: AdapterOptions = {}) {
    this.store = options.store ?? window.localStorage;
    this.now = options.now ?? (() => new Date());
    this.createId = options.createId ?? newId;
  }

  async snapshot(): Promise<AppData> {
    return this.read();
  }

  async listSubcategories(category?: Category): Promise<Subcategory[]> {
    return this.read().subcategories.filter((s) => !category || s.category === category);
  }

  async createSubcategory({ category, name }: NewSubcategory): Promise<Subcategory> {
    const data = this.read();
    if (name.trim() === '') throw new StorageError('VALIDATION', 'Name is required.');
    if (!isNameAvailable(data.subcategories, category, name)) {
      throw new StorageError('DUPLICATE', 'That subcategory already exists.');
    }
    const subcategory: Subcategory = {
      id: this.createId(), category, name: name.trim(), createdAt: this.now().toISOString(),
    };
    this.write({ ...data, subcategories: [...data.subcategories, subcategory] });
    return subcategory;
  }

  async listEntries({ category, windowAsOf }: EntryQuery = {}): Promise<Entry[]> {
    return this.read().entries.filter((e) =>
      (!category || categoryOf(e.kind) === category) &&
      (!windowAsOf || (e.archivedAt === null && isInRollingWindow(e, windowAsOf))),
    );
  }

  async createEntry(input: NewDatedEntry): Promise<DatedEntry> {
    if (!isISODate(input.date)) throw new StorageError('VALIDATION', 'Invalid date.');
    const entry: DatedEntry = { ...input, ...this.stamp(input.title) };
    this.insert(entry);
    return entry;
  }

  async createDistributedExpense(input: NewDistributedExpense): Promise<DistributedRecord> {
    const { startDate, endDate } = input;
    if (!isISODate(startDate) || !isISODate(endDate) || endDate < startDate) {
      throw new StorageError('VALIDATION', 'Invalid date range.');
    }
    const parent: DistributedExpense = {
      ...input, ...this.stamp(input.title), kind: 'expense.distributed',
    };
    this.insert(parent); // parent and allocations are saved in one write
    return { parent, allocations: allocationsFor(parent) };
  }

  async listAllocations(parentId?: EntryId): Promise<StoredAllocation[]> {
    return this.read().entries
      .filter((e) => !parentId || e.id === parentId)
      .flatMap(allocationsFor);
  }

  async deleteWithReversal(id: EntryId): Promise<Reversal> {
    const data = this.read();
    const entry = data.entries.find((e) => e.id === id);
    if (!entry) throw new StorageError('NOT_FOUND', 'Entry not found.');
    this.write(deleteEntry(data, id));
    return { entry, allocations: allocationsFor(entry) };
  }

  async getSettings(): Promise<Settings> {
    return this.read().settings;
  }

  async saveSettings(settings: Settings): Promise<void> {
    this.write({ ...this.read(), settings });
  }

  async runRetention(): Promise<RetentionReport> {
    const data = this.read();
    const now = this.now();
    const next = applyRetention(data, todayLocal(now), now.toISOString());
    const archivedCount = (d: AppData): number => d.entries.filter((e) => e.archivedAt).length;
    const deleted = data.entries.length - next.entries.length;
    const archived = deleted > 0 ? 0 : archivedCount(next) - archivedCount(data);
    if (deleted > 0 || archived > 0) this.write(next);
    return { mode: data.settings.retentionMode, archived, deleted };
  }

  async exportJson(): Promise<string> {
    return exportBackup(this.read(), this.now());
  }

  async previewImport(json: string, mode: ImportMode): Promise<ImportPreview> {
    return this.plan(json, mode).preview;
  }

  async importJson(json: string, mode: ImportMode): Promise<ImportPreview> {
    const { next, preview } = this.plan(json, mode);
    this.write(next);
    return preview;
  }

  async getRecoveryNotice(): Promise<string | null> {
    this.read(); // triggers recovery if needed
    return this.store.getItem(RECOVERY_KEY) || null;
  }

  async dismissRecoveryNotice(): Promise<void> {
    this.set(RECOVERY_KEY, '');
  }

  private plan(json: string, mode: ImportMode) {
    const plan = planImport(this.read(), json, mode);
    if (!plan.ok) throw new StorageError('VALIDATION', plan.error);
    return plan;
  }

  private stamp(title: string) {
    return {
      id: this.createId(),
      title: title.trim(),
      createdAt: this.now().toISOString(),
      archivedAt: null,
    };
  }

  /** Enforces "subcategory must exist first", including the right category. */
  private insert(entry: Entry): void {
    const data = this.read();
    const sub = data.subcategories.find((s) => s.id === entry.subcategoryId);
    if (!sub || sub.category !== categoryOf(entry.kind)) {
      throw new StorageError('SUBCATEGORY_MISSING', 'Create a subcategory in this category first.');
    }
    this.write({ ...data, entries: [...data.entries, entry] });
  }

  private read(): AppData {
    const raw = this.store.getItem(STORAGE_KEY);
    if (raw === null) return structuredClone(EMPTY_DATA);

    let document: unknown;
    try {
      document = JSON.parse(raw);
    } catch {
      return this.recover(raw);
    }
    if (typeof document !== 'object' || document === null) return this.recover(raw);
    const { schemaVersion, data } = document as Partial<Record<keyof StoredDocument, unknown>>;
    if (typeof schemaVersion === 'number' && schemaVersion > SCHEMA_VERSION) {
      // Newer app version wrote this: refuse, never downgrade or quarantine.
      throw new StorageError('UNSUPPORTED_VERSION', 'Data was saved by a newer version.');
    }
    const result = validateData(data);
    return schemaVersion === SCHEMA_VERSION && result.ok ? result.data : this.recover(raw);
  }

  /** Copy the bad value aside BEFORE replacing it. If the copy fails, the original stays. */
  private recover(raw: string): AppData {
    const quarantine = `${STORAGE_KEY}_corrupt_${this.now().getTime()}`;
    this.set(quarantine, raw);
    this.set(RECOVERY_KEY, quarantine);
    const empty = structuredClone(EMPTY_DATA);
    this.write(empty);
    return empty;
  }

  private write(data: AppData): void {
    const checked = validateData(data);
    if (!checked.ok) throw new StorageError('VALIDATION', checked.error);
    const document: StoredDocument = {
      schemaVersion: SCHEMA_VERSION,
      data: checked.data,
      allocations: checked.data.entries.flatMap(allocationsFor),
    };
    this.set(STORAGE_KEY, JSON.stringify(document));
  }

  private set(key: string, value: string): void {
    try {
      this.store.setItem(key, value);
    } catch {
      throw new StorageError('WRITE_FAILED', 'Could not save. Browser storage may be full or blocked.');
    }
  }
}
