import type {
  AppData, Category, DatedEntry, Entry, EntryId, Settings, Subcategory,
} from '../types/domain';
import type { ImportMode, ImportPreview } from './importPlan';
import { StorageError } from './StorageAdapter';
import type {
  DistributedRecord, EntryQuery, NewDatedEntry, NewDistributedExpense, NewSubcategory,
  RetentionReport, Reversal, StorageAdapter, StoredAllocation,
} from './StorageAdapter';

export interface SupabaseConfig {
  url: string;
  anonKey: string; // publishable (or legacy anon) key only, never secret/service_role
}

export function readSupabaseConfig(env: ImportMetaEnv = import.meta.env): SupabaseConfig | null {
  const url = env.VITE_SUPABASE_URL;
  const anonKey = env.VITE_SUPABASE_ANON_KEY;
  return url && anonKey ? { url, anonKey } : null;
}

const todo = (method: string): Promise<never> =>
  Promise.reject(new StorageError('NOT_IMPLEMENTED', `SupabaseAdapter.${method}`));

/** Skeleton, not wired. Tables and RLS: supabase/schema.sql. Needs @supabase/supabase-js and auth. */
export class SupabaseAdapter implements StorageAdapter {
  readonly config: SupabaseConfig;

  constructor(config: SupabaseConfig) {
    this.config = config;
  }

  snapshot(): Promise<AppData> { return todo('snapshot'); } // TODO: select all four tables
  listSubcategories(_category?: Category): Promise<Subcategory[]> { return todo('listSubcategories'); }
  createSubcategory(_input: NewSubcategory): Promise<Subcategory> { return todo('createSubcategory'); }
  listEntries(_query?: EntryQuery): Promise<Entry[]> { return todo('listEntries'); }
  createEntry(_input: NewDatedEntry): Promise<DatedEntry> { return todo('createEntry'); }
  // TODO: one RPC inserting parent + allocate() rows in a transaction
  createDistributedExpense(_input: NewDistributedExpense): Promise<DistributedRecord> {
    return todo('createDistributedExpense');
  }
  listAllocations(_parentId?: EntryId): Promise<StoredAllocation[]> { return todo('listAllocations'); }
  // TODO: delete the parent; ON DELETE CASCADE removes its allocations
  deleteWithReversal(_id: EntryId): Promise<Reversal> { return todo('deleteWithReversal'); }
  getSettings(): Promise<Settings> { return todo('getSettings'); }
  saveSettings(_settings: Settings): Promise<void> { return todo('saveSettings'); }
  runRetention(): Promise<RetentionReport> { return todo('runRetention'); } // TODO: applyRetention + RPC
  exportJson(): Promise<string> { return todo('exportJson'); } // TODO: exportBackup(snapshot())
  previewImport(_json: string, _mode: ImportMode): Promise<ImportPreview> { return todo('previewImport'); }
  importJson(_json: string, _mode: ImportMode): Promise<ImportPreview> { return todo('importJson'); } // TODO: planImport + RPC
  getRecoveryNotice(): Promise<string | null> { return Promise.resolve(null); }
  dismissRecoveryNotice(): Promise<void> { return Promise.resolve(); }
}
