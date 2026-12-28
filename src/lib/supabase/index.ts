// Ekspor HANYA helper config & browser client di sini agar aman diimpor oleh client components.
// Untuk server components / route handlers, impor langsung dari "@/lib/supabase/server".
export { getSupabaseEnv, isSupabaseConfigured, type SupabaseEnv } from "./config";
export { getSupabase, getSupabaseBrowserClient } from "./client";
