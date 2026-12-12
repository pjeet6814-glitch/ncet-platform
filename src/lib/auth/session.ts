import "server-only";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/database";

export interface SessionContext {
  configured: boolean;
  user: User | null;
  profile: ProfileRow | null;
  error: string | null;
}

/**
 * Resolves the current authenticated user and their database profile on the server.
 */
export async function getCurrentSession(): Promise<SessionContext> {
  await io();
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      user: null,
      profile: null,
      error: null,
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      configured: true,
      user: null,
      profile: null,
      error: null,
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    return {
      configured: true,
      user,
      profile: null,
      error: "Unable to load account profile from the database.",
    };
  }

  return {
    configured: true,
    user,
    profile,
    error: null,
  };
}

/**
 * Enforces an authenticated active student (or admin) session on the server.
 */
export async function requireAuthenticatedSession(nextPath = "/dashboard") {
  const session = await getCurrentSession();

  if (!session.configured) {
    return {
      configured: false as const,
      user: null,
      profile: null,
      error: "Supabase authentication is not configured yet.",
    };
  }

  if (!session.user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  if (session.profile && !session.profile.is_active) {
    redirect("/login?error=account_disabled");
  }

  return {
    configured: true as const,
    user: session.user,
    profile: session.profile,
    error: session.error,
  };
}

/**
 * Enforces server-verified administrator privileges.
 * Unauthenticated users are redirected to /login; non-admins to /dashboard.
 */
export async function requireAdminSession(nextPath = "/admin") {
  const session = await requireAuthenticatedSession(nextPath);

  if (!session.configured) {
    return session;
  }

  if (!session.profile || session.profile.role !== "admin" || !session.profile.is_active) {
    redirect("/dashboard");
  }

  return session;
}

