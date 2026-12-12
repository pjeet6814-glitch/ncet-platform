import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getSupabaseAdminEnv } from "@/lib/env";

/**
 * Server-only Supabase client authenticated with the service-role key.
 * Guarded by `server-only` so it can never be bundled into client code.
 */
export function createAdminSupabaseClient() {
  const env = getSupabaseAdminEnv();
  if (!env) {
    return null;
  }

  return createClient<Database>(env.url, env.serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

