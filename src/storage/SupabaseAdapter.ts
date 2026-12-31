import { validateData } from '../lib/backup';
import { EMPTY_DATA } from '../types/domain';
import type { AppData } from '../types/domain';
import { DocumentAdapter } from './DocumentAdapter';
import type { Change, ClockOptions } from './DocumentAdapter';
import { StorageError } from './StorageAdapter';

const SCHEMA_VERSION = 1;
const MAX_ATTEMPTS = 4;

/** Where one account's ledger lives. See supabaseDocumentStore.ts. */
export interface DocumentStore {
  /** null if this account has never saved. */
  read(): Promise<{ document: unknown; version: number } | null>;
  /**
   * Saves only if the stored version still equals `expected` (null: nothing stored yet).
   * false means another device saved first.
   */
  write(document: unknown, expected: number | null): Promise<boolean>;
}

export class SupabaseAdapter extends DocumentAdapter {
  private readonly documents: DocumentStore;

  constructor(documents: DocumentStore, options: ClockOptions = {}) {
    super(options);
    this.documents = documents;
  }

  protected async load(): Promise<AppData> {
    return (await this.fetch()).data;
  }

  protected async change<T>(run: (data: AppData) => Change<T>): Promise<T> {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const { data, version } = await this.fetch();
      const { next, result } = run(data);
      if (!next) return result;
      const checked = validateData(next);
      if (!checked.ok) throw new StorageError('VALIDATION', checked.error);
      const document = { schemaVersion: SCHEMA_VERSION, data: checked.data };
      if (await this.documents.write(document, version)) return result;
    }
    throw new StorageError('WRITE_FAILED', 'Another device is saving at the same time. Try again.');
  }

  /** Unreadable cloud data is reported, never overwritten. */
  private async fetch(): Promise<{ data: AppData; version: number | null }> {
    const stored = await this.documents.read();
    if (!stored) return { data: structuredClone(EMPTY_DATA), version: null };
    const { schemaVersion, data } = (stored.document ?? {}) as { schemaVersion?: unknown; data?: unknown };
    if (typeof schemaVersion === 'number' && schemaVersion > SCHEMA_VERSION) {
      throw new StorageError('UNSUPPORTED_VERSION', 'Data was saved by a newer version. Reload the page.');
    }
    const result = validateData(data);
    if (schemaVersion !== SCHEMA_VERSION || !result.ok) {
      throw new StorageError('VALIDATION', 'Your account data could not be read. It has not been changed.');
    }
    return { data: result.data, version: stored.version };
  }

  async getRecoveryNotice(): Promise<string | null> {
    return null;
  }

  async dismissRecoveryNotice(): Promise<void> {}
}
