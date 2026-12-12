import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { getCurrentSession } from "@/lib/auth/session";
import { sanitizeNextPath } from "@/lib/auth/redirects";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Student Sign In",
  description: "Sign in to access your NCET mock tests and attempt history.",
};

const errorMessages: Record<string, string> = {
  account_disabled:
    "Your account is currently disabled. Contact support for assistance.",
  missing_code: "Email verification code was missing. Please try signing in.",
  verification_failed:
    "Email verification link expired or was invalid. Try signing in or registering again.",
  not_configured: "Supabase authentication environment variables are not configured.",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const [session, resolvedParams] = await Promise.all([
    getCurrentSession(),
    searchParams,
  ]);

  if (session.user) {
    const defaultDestination =
      session.profile?.role === "admin" ? "/admin" : "/dashboard";
    redirect(sanitizeNextPath(resolvedParams.next, defaultDestination));
  }

  const queryMessage = resolvedParams.error
    ? errorMessages[resolvedParams.error] ?? null
    : null;

  return (
    <>
      {!session.configured ? (
        <StatusNotice
          className="mt-5"
          title="Supabase Environment Not Configured"
          description="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local and apply the migrations in supabase/migrations/ to enable live authentication."
        />
      ) : null}

      <LoginForm
        configured={session.configured}
        nextPath={resolvedParams.next}
        queryMessage={queryMessage}
      />
    </>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <section className="py-12 sm:py-16">
      <Container className="max-w-lg">
        <div className="rounded-lg border border-border bg-background p-6 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-primary">
            <LockKeyhole className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
            Sign In
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Access your student dashboard, mock examination attempts, and
            server-verified performance history.
          </p>

          <Suspense
            fallback={
              <p className="mt-6 text-sm text-muted-foreground">
                Checking authentication session...
              </p>
            }
          >
            <LoginContent searchParams={searchParams} />
          </Suspense>
        </div>
      </Container>
    </section>
  );
}
