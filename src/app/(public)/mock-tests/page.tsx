import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FolderOpen } from "lucide-react";
import { getCurrentSession } from "@/lib/auth/session";
import { getPublishedExams } from "@/lib/exams/catalogue";
import { MockTestsCatalogueClient } from "@/components/mock-tests/mock-tests-catalogue-client";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";

export const metadata: Metadata = {
  title: "Mock Tests",
  description:
    "Browse published NCET full-length, subject-wise, and chapter-wise mock examinations.",
};

const modeOptions = [
  { label: "All Formats", value: "" },
  { label: "Full-Length", value: "full_length" },
  { label: "Subject-Wise", value: "subject_wise" },
  { label: "Chapter-Wise", value: "chapter_wise" },
];

async function MockTestsCatalogue({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; q?: string; subject?: string }>;
}) {
  const [resolved, session] = await Promise.all([
    searchParams,
    getCurrentSession(),
  ]);
  const activeMode = resolved.mode ?? "";
  const { configured, exams, error } = await getPublishedExams({
    mode: activeMode || undefined,
    userId: session.user?.id,
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2">
        {modeOptions.map((option) => {
          const isSelected = activeMode === option.value;
          const href = option.value
            ? `/mock-tests?mode=${encodeURIComponent(option.value)}`
            : "/mock-tests";
          return (
            <Link
              key={option.label}
              href={href}
              className={`rounded-md border px-3.5 py-2 text-sm font-medium transition-colors ${
                isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-surface hover:text-foreground"
              }`}
            >
              {option.label}
            </Link>
          );
        })}
      </div>

      {!configured ? (
        <StatusNotice
          title="Supabase Environment Not Configured"
          description="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local and apply the migrations in supabase/migrations/ to load published examinations from PostgreSQL."
        />
      ) : null}

      {error ? (
        <StatusNotice title="Unable to Load Catalogue" description={error} />
      ) : null}

      {configured && !error && exams.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-8 text-center sm:p-12">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-border bg-background text-primary">
            <FolderOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            No mock tests published yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            {activeMode
              ? "No published examinations match the selected format filter right now."
              : "Published NCET mock tests will appear here as soon as administrators verify questions and publish examinations."}
          </p>
          {activeMode ? (
            <div className="mt-5">
              <Button variant="outline" asChild>
                <Link href="/mock-tests">Show All Formats</Link>
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {exams.length > 0 ? (
        <MockTestsCatalogueClient
          exams={exams}
          initialQuery={resolved.q ?? ""}
          initialSubject={resolved.subject ?? ""}
        />
      ) : null}
    </div>
  );
}

export default function MockTestsPage({
  searchParams,
}: PageProps<"/mock-tests">) {
  return (
    <section className="py-12 sm:py-16">
      <Container className="space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              Examination Catalogue
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              NCET Mock Examinations
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground">
              Browse published full-length mock tests, subject-wise drills, and
              chapter-wise practice examinations loaded directly from PostgreSQL.
            </p>
          </div>
          <Button variant="outline" asChild className="self-start sm:self-auto">
            <Link href="/practice">
              Practice by Topic
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">
              Loading examination catalogue...
            </p>
          }
        >
          <MockTestsCatalogue searchParams={searchParams} />
        </Suspense>
      </Container>
    </section>
  );
}
