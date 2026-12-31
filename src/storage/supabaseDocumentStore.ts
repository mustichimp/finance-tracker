import type { SupabaseClient } from '@supabase/supabase-js';
import { StorageError } from './StorageAdapter';
import type { DocumentStore } from './SupabaseAdapter';

const TABLE = 'ledgers';
const UNIQUE_VIOLATION = '23505';

const failed = (action: 'load' | 'save'): StorageError =>
  new StorageError('WRITE_FAILED', `Could not ${action} your data. Check your connection and try again.`);

/** One row per account; Row Level Security limits every query to the signed-in user. */
export function supabaseDocumentStore(client: SupabaseClient, userId: string): DocumentStore {
  return {
    async read() {
      const { data, error } = await client
        .from(TABLE).select('document, version').eq('user_id', userId).maybeSingle();
      if (error) throw failed('load');
      return data ? { document: data.document as unknown, version: data.version as number } : null;
    },

    async write(document, expected) {
      if (expected === null) {
        const { error } = await client.from(TABLE).insert({ user_id: userId, document, version: 1 });
        if (error?.code === UNIQUE_VIOLATION) return false;
        if (error) throw failed('save');
        return true;
      }
      const { data, error } = await client
        .from(TABLE)
        .update({ document, version: expected + 1, updated_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('version', expected)
        .select('version');
      if (error) throw failed('save');
      return data.length === 1;
    },
  };
}

/** Calls onChange when this account's ledger changes elsewhere. Returns an unsubscribe. */
export function watchLedger(client: SupabaseClient, userId: string, onChange: () => void): () => void {
  const channel = client
    .channel(`ledger-${userId}-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes',
      { event: '*', schema: 'public', table: TABLE, filter: `user_id=eq.${userId}` },
      () => onChange())
    // Also catch anything saved between the first load and the subscription.
    .subscribe((status) => { if (status === 'SUBSCRIBED') onChange(); });
  return () => { void client.removeChannel(channel); };
}
