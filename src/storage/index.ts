import type { SupabaseClient } from '@supabase/supabase-js';
import { LocalStorageAdapter } from './LocalStorageAdapter';
import type { StorageAdapter } from './StorageAdapter';
import { SupabaseAdapter } from './SupabaseAdapter';
import { supabaseDocumentStore } from './supabaseDocumentStore';

/** The one place that picks a backend: the account when signed in, otherwise this browser. */
export const createStorage = (cloud?: { client: SupabaseClient; userId: string }): StorageAdapter =>
  cloud
    ? new SupabaseAdapter(supabaseDocumentStore(cloud.client, cloud.userId))
    : new LocalStorageAdapter();

export * from './StorageAdapter';
