import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UserPlus } from "lucide-react";
import { getCurrentSession } from "@/lib/auth/session";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Student Registration",
  description: "Create a student account for the NCET Exam Portal.",
};

async function RegisterContent() {
  const session = await getCurrentSession();

  if (session.user) {
    redirect(session.profile?.role === "admin" ? "/admin" : "/dashboard");
  }

  return (
    <>
      {!session.configured ? (
        <StatusNotice
          className="mt-5"
          title="Supabase Environment Not Configured"
          description="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local and apply the migrations in supabase/migrations/ to enable account creation."
        />
      ) : null}

      <RegisterForm configured={session.configured} />
    </>
  );
}

export default function RegisterPage() {
  return (
    <section className="py-12 sm:py-16">
      <Container className="max-w-lg">
        <div className="rounded-lg border border-border bg-background p-6 sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-primary">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
            Create Student Account
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Register with your email address to attempt NCET mock tests and
            maintain your verified test history.
          </p>

          <Suspense
            fallback={
              <p className="mt-6 text-sm text-muted-foreground">
                Checking registration availability...
              </p>
            }
          >
            <RegisterContent />
          </Suspense>
        </div>
      </Container>
    </section>
  );
}
