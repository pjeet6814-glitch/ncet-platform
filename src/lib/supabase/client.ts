import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { getSupabasePublicEnv } from "@/lib/env";

/**
 * Creates a browser Supabase client using ONLY public anon credentials.
 * Returns null if Supabase public environment variables are not configured.
 */
export function createBrowserSupabaseClient() {
  const env = getSupabasePublicEnv();
  if (!env) {
    return null;
  }

  return createBrowserClient<Database>(env.url, env.anonKey);
}

