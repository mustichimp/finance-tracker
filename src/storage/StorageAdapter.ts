import type {
  Allocation, AppData, Category, DatedEntry, DistributedExpense, Entry, EntryId,
  ISODate, RetentionMode, Settings, Subcategory,
} from '../types/domain';
import type { DataCounts, ImportMode, ImportPreview } from './importPlan';

export type NewSubcategory = Pick<Subcategory, 'category' | 'name'>;
type Generated = 'id' | 'createdAt' | 'archivedAt';
export type NewDatedEntry = Omit<DatedEntry, Generated>;
export type NewDistributedExpense = Omit<DistributedExpense, Generated | 'kind'>;

export interface StoredAllocation extends Allocation {
  parentId: EntryId;
}

export interface EntryQuery {
  category?: Category;
  /** Set to apply the rolling 365-day filter as of this date. */
  windowAsOf?: ISODate;
}

export interface DistributedRecord {
  parent: DistributedExpense;
  allocations: StoredAllocation[];
}

export interface Reversal {
  entry: Entry;
  allocations: StoredAllocation[]; // removed with the parent; [] for dated entries
}

export interface RetentionReport {
  mode: RetentionMode;
  archived: number;
  deleted: number;
}

export type StorageErrorCode =
  | 'VALIDATION' | 'SUBCATEGORY_MISSING' | 'DUPLICATE' | 'NOT_FOUND'
  | 'WRITE_FAILED' | 'UNSUPPORTED_VERSION' | 'NOT_IMPLEMENTED';

export class StorageError extends Error {
  readonly code: StorageErrorCode;
  constructor(code: StorageErrorCode, message: string) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
  }
}

/** UI depends on this only. All failures reject with StorageError. */
export interface StorageAdapter {
  /** Full state, for the pure calculation utilities. */
  snapshot(): Promise<AppData>;

  listSubcategories(category?: Category): Promise<Subcategory[]>;
  createSubcategory(input: NewSubcategory): Promise<Subcategory>;

  listEntries(query?: EntryQuery): Promise<Entry[]>;
  createEntry(input: NewDatedEntry): Promise<DatedEntry>;
  createDistributedExpense(input: NewDistributedExpense): Promise<DistributedRecord>;
  listAllocations(parentId?: EntryId): Promise<StoredAllocation[]>;
  /** Atomic. Removes the entry and, for a distributed parent, every allocation. */
  deleteWithReversal(id: EntryId): Promise<Reversal>;

  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<void>;
  /** Applies settings.retentionMode. No-op while 'off' (default). */
  runRetention(): Promise<RetentionReport>;

  exportJson(): Promise<string>;
  /** Validates and counts. Writes nothing. */
  previewImport(json: string, mode: ImportMode): Promise<ImportPreview>;
  importJson(json: string, mode: ImportMode): Promise<ImportPreview>;

  /** Non-null if unreadable data was set aside; the value says where. */
  getRecoveryNotice(): Promise<string | null>;
  /** Hides the notice. The set-aside copy is kept. */
  dismissRecoveryNotice(): Promise<void>;
}

export type { DataCounts, ImportMode, ImportPreview };
