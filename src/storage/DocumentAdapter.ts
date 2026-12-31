import { exportBackup } from '../lib/backup';
import { isISODate, todayLocal } from '../lib/dates';
import { categoryOf, deleteEntry } from '../lib/ledger';
import { applyRetention, isInRollingWindow } from '../lib/retention';
import { isNameAvailable } from '../lib/subcategories';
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

export interface ClockOptions {
  now?: () => Date;
  createId?: () => string;
}

/** What one change wants: the data to save (omit to save nothing) and what to return. */
export interface Change<T> {
  next?: AppData;
  result: T;
}

/**
 * Every storage rule, written once over "load the ledger" and "change the ledger".
 * A change function must be pure apart from ids and timestamps: the cloud adapter
 * runs it again if another device saved first.
 */
export abstract class DocumentAdapter implements StorageAdapter {
  protected readonly now: () => Date;
  protected readonly createId: () => string;

  constructor(options: ClockOptions = {}) {
    this.now = options.now ?? (() => new Date());
    this.createId = options.createId ?? newId;
  }

  protected abstract load(): Promise<AppData>;
  protected abstract change<T>(run: (data: AppData) => Change<T>): Promise<T>;
  abstract getRecoveryNotice(): Promise<string | null>;
  abstract dismissRecoveryNotice(): Promise<void>;

  async snapshot(): Promise<AppData> {
    return this.load();
  }

  async listSubcategories(category?: Category): Promise<Subcategory[]> {
    return (await this.load()).subcategories.filter((s) => !category || s.category === category);
  }

  async createSubcategory({ category, name }: NewSubcategory): Promise<Subcategory> {
    if (name.trim() === '') throw new StorageError('VALIDATION', 'Name is required.');
    const subcategory: Subcategory = {
      id: this.createId(), category, name: name.trim(), createdAt: this.now().toISOString(),
    };
    return this.change((data) => {
      if (!isNameAvailable(data.subcategories, category, name)) {
        throw new StorageError('DUPLICATE', 'That subcategory already exists.');
      }
      return {
        next: { ...data, subcategories: [...data.subcategories, subcategory] },
        result: subcategory,
      };
    });
  }

  async listEntries({ category, windowAsOf }: EntryQuery = {}): Promise<Entry[]> {
    return (await this.load()).entries.filter((e) =>
      (!category || categoryOf(e.kind) === category) &&
      (!windowAsOf || (e.archivedAt === null && isInRollingWindow(e, windowAsOf))),
    );
  }

  async createEntry(input: NewDatedEntry): Promise<DatedEntry> {
    if (!isISODate(input.date)) throw new StorageError('VALIDATION', 'Invalid date.');
    const entry: DatedEntry = { ...input, ...this.stamp(input.title) };
    await this.insert(entry);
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
    await this.insert(parent); // parent and allocations are saved in one write
    return { parent, allocations: allocationsFor(parent) };
  }

  async listAllocations(parentId?: EntryId): Promise<StoredAllocation[]> {
    return (await this.load()).entries
      .filter((e) => !parentId || e.id === parentId)
      .flatMap(allocationsFor);
  }

  async deleteWithReversal(id: EntryId): Promise<Reversal> {
    return this.change((data) => {
      const entry = data.entries.find((e) => e.id === id);
      if (!entry) throw new StorageError('NOT_FOUND', 'Entry not found.');
      return { next: deleteEntry(data, id), result: { entry, allocations: allocationsFor(entry) } };
    });
  }

  async getSettings(): Promise<Settings> {
    return (await this.load()).settings;
  }

  async saveSettings(settings: Settings): Promise<void> {
    await this.change((data) => ({ next: { ...data, settings }, result: undefined }));
  }

  async runRetention(): Promise<RetentionReport> {
    return this.change((data) => {
      const now = this.now();
      const next = applyRetention(data, todayLocal(now), now.toISOString());
      const archivedCount = (d: AppData): number => d.entries.filter((e) => e.archivedAt).length;
      const deleted = data.entries.length - next.entries.length;
      const archived = deleted > 0 ? 0 : archivedCount(next) - archivedCount(data);
      return {
        ...(deleted > 0 || archived > 0 ? { next } : {}),
        result: { mode: data.settings.retentionMode, archived, deleted },
      };
    });
  }

  async exportJson(): Promise<string> {
    return exportBackup(await this.load(), this.now());
  }

  async previewImport(json: string, mode: ImportMode): Promise<ImportPreview> {
    return this.plan(await this.load(), json, mode).preview;
  }

  async importJson(json: string, mode: ImportMode): Promise<ImportPreview> {
    return this.change((data) => {
      const { next, preview } = this.plan(data, json, mode);
      return { next, result: preview };
    });
  }

  private plan(current: AppData, json: string, mode: ImportMode) {
    const plan = planImport(current, json, mode);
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
  private async insert(entry: Entry): Promise<void> {
    await this.change((data) => {
      const sub = data.subcategories.find((s) => s.id === entry.subcategoryId);
      if (!sub || sub.category !== categoryOf(entry.kind)) {
        throw new StorageError('SUBCATEGORY_MISSING', 'Create a subcategory in this category first.');
      }
      return { next: { ...data, entries: [...data.entries, entry] }, result: undefined };
    });
  }
}
