import { createClient } from '@supabase/supabase-js';
import { readSupabaseConfig } from './config';

/** Google sends failures back in the address; read them before the client tidies it. */
function takeSignInError(): string | null {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('error')) return null;
  const message = url.searchParams.get('error_description') ?? 'Sign-in was cancelled.';
  for (const key of ['error', 'error_code', 'error_description']) url.searchParams.delete(key);
  if (url.hash.startsWith('#error')) url.hash = '';
  window.history.replaceState(null, '', url);
  return message;
}

const config = readSupabaseConfig();

export const signInError = config ? takeSignInError() : null;

/** PKCE returns a ?code= query, which does not clash with the app's #/ routes. */
export const supabase = config
  ? createClient(config.url, config.anonKey, { auth: { flowType: 'pkce' } })
  : null;
