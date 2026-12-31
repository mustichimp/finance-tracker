import { LocalStorageAdapter } from './LocalStorageAdapter';
import type { StorageAdapter } from './StorageAdapter';

/** The one place to switch backends. */
export const createStorage = (): StorageAdapter => new LocalStorageAdapter();

export * from './StorageAdapter';
