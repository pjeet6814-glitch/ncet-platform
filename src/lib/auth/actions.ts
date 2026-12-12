"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getAppOrigin } from "@/lib/env";
import { sanitizeNextPath } from "@/lib/auth/redirects";
import { loginSchema, registerSchema } from "@/lib/auth/schemas";

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message: string;
  fieldErrors?: Record<string, string>;
  needsEmailConfirmation?: boolean;
  unconfirmedEmail?: string;
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "form");
      if (!fieldErrors[field]) {
        fieldErrors[field] = issue.message;
      }
    }
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors,
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      status: "error",
      message:
        "Supabase environment variables are not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable sign in.",
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    const rawMessage = error?.message ?? "Invalid email or password.";
    const needsConfirmation = /email not confirmed/i.test(rawMessage);
    return {
      status: "error",
      message: needsConfirmation
        ? "Your email address is not confirmed yet. Check your inbox (and spam folder) for the verification link, or resend it below."
        : rawMessage,
      needsEmailConfirmation: needsConfirmation,
      unconfirmedEmail: needsConfirmation ? parsed.data.email : undefined,
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profile && !profile.is_active) {
    await supabase.auth.signOut();
    return {
      status: "error",
      message: "Your account is currently disabled. Contact support for assistance.",
    };
  }

  revalidatePath("/", "layout");

  const defaultDestination = profile?.role === "admin" ? "/admin" : "/dashboard";
  const target = parsed.data.next
    ? sanitizeNextPath(parsed.data.next, defaultDestination)
    : defaultDestination;

  redirect(target);
}

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = registerSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    targetExamCode: formData.get("targetExamCode") ?? "NCET",
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "form");
      if (!fieldErrors[field]) {
        fieldErrors[field] = issue.message;
      }
    }
    return {
      status: "error",
      message: "Please review your registration details.",
      fieldErrors,
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      status: "error",
      message:
        "Supabase environment variables are not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable registration.",
    };
  }

  const requestHeaders = await headers();
  const host = requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const fallbackOrigin = host ? `${protocol}://${host}` : undefined;
  const origin = getAppOrigin(fallbackOrigin);

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        target_exam_code: parsed.data.targetExamCode,
      },
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    return {
      status: "error",
      message: error.message,
    };
  }

  // If email confirmation is disabled in Supabase project settings, session is active immediately
  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/dashboard");
  }

  return {
    status: "success",
    message:
      "Account created. Check your email inbox for the verification link before signing in.",
  };
}

export async function resendConfirmationAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const rawEmail = String(formData.get("email") ?? "").trim();
  const parsed = loginSchema.shape.email.safeParse(rawEmail);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a valid email address to resend verification.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      status: "error",
      message: "Supabase environment variables are not configured.",
    };
  }

  const requestHeaders = await headers();
  const host = requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const fallbackOrigin = host ? `${protocol}://${host}` : undefined;
  const origin = getAppOrigin(fallbackOrigin);

  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
    },
  });

  if (error) {
    return {
      status: "error",
      message: error.message,
      needsEmailConfirmation: true,
      unconfirmedEmail: parsed.data,
    };
  }

  return {
    status: "success",
    message:
      "Verification email resent. Check your inbox and spam folder to confirm your account.",
  };
}

export async function signOutAction() {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}

