export interface SupabaseConfig {
  url: string;
  anonKey: string; // publishable (or legacy anon) key only, never secret/service_role
}

/** null when cloud sync is not set up; the app then works exactly as a browser-only app. */
export function readSupabaseConfig(env: ImportMetaEnv = import.meta.env): SupabaseConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim();
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  try {
    return { url: new URL(url).origin, anonKey }; // tolerates a pasted /rest/v1/ or trailing slash
  } catch {
    return null;
  }
}
