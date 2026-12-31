import { validateData } from '../lib/backup';
import { EMPTY_DATA } from '../types/domain';
import type { AppData } from '../types/domain';
import { allocationsFor } from './allocations';
import { DocumentAdapter } from './DocumentAdapter';
import type { Change, ClockOptions } from './DocumentAdapter';
import { StorageError } from './StorageAdapter';
import type { StoredAllocation } from './StorageAdapter';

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

export interface AdapterOptions extends ClockOptions {
  store?: KeyValueStore;
}

export class LocalStorageAdapter extends DocumentAdapter {
  private readonly store: KeyValueStore;

  constructor(options: AdapterOptions = {}) {
    super(options);
    this.store = options.store ?? window.localStorage;
  }

  protected async load(): Promise<AppData> {
    return this.read();
  }

  protected async change<T>(run: (data: AppData) => Change<T>): Promise<T> {
    const { next, result } = run(this.read());
    if (next) this.write(next);
    return result;
  }

  async getRecoveryNotice(): Promise<string | null> {
    this.read(); // triggers recovery if needed
    return this.store.getItem(RECOVERY_KEY) || null;
  }

  async dismissRecoveryNotice(): Promise<void> {
    this.set(RECOVERY_KEY, '');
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
