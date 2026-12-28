import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv, isSupabaseConfigured } from "./config";

let client: SupabaseClient | null = null;

/** Browser Supabase client singleton (memakai @supabase/ssr). null bila env belum diisi. */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  const env = getSupabaseEnv();
  if (!env) return null;
  if (!client) {
    client = createBrowserClient(env.url, env.anonKey);
  }
  return client;
}

export { getSupabaseBrowserClient as getSupabase, isSupabaseConfigured };
