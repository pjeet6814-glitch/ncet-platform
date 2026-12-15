import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requireAuthenticatedSession } from "@/lib/auth/session";
import { loadPracticeBankData } from "@/lib/practice/service";
import { PracticeWorkspaceClient } from "@/components/practice/practice-workspace-client";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";

export const metadata: Metadata = {
  title: "Topic & Subject Practice",
  description:
    "Practice and review individual NCET questions filtered by subject category, subject, topic, difficulty, or keyword.",
};

async function PracticeContent({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    subjectId?: string;
    topicId?: string;
    difficulty?: string;
    q?: string;
    page?: string;
  }>;
}) {
  const [session, resolved] = await Promise.all([
    requireAuthenticatedSession("/practice"),
    searchParams,
  ]);

  if (!session.configured || !session.user) {
    return (
      <StatusNotice
        title="Supabase Environment Not Configured"
        description="Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to access the question practice bank."
      />
    );
  }

  const parsedPage = Number.parseInt(resolved.page ?? "1", 10);
  const activeFilters = {
    category: resolved.category ?? "",
    subjectId: resolved.subjectId ?? "",
    topicId: resolved.topicId ?? "",
    difficulty: resolved.difficulty ?? "",
    query: resolved.q ?? "",
  };

  const data = await loadPracticeBankData({
    ...activeFilters,
    page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
    pageSize: 20,
  });

  if (!data.configured) {
    return (
      <StatusNotice
        title="Service Role Key Missing"
        description="Set SUPABASE_SERVICE_ROLE_KEY in .env.local to serve individual practice questions securely."
      />
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Question Bank Practice &amp; Review
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Practice by Topic &amp; Subject Category
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Filter published NCET questions by section category, subject, topic,
            or difficulty. Check answers individually or reveal detailed
            explanations while reviewing.
          </p>
        </div>

        <Button variant="outline" asChild className="self-start sm:self-auto">
          <Link href="/mock-tests">
            Full Timed Mock Tests
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {data.error ? (
        <StatusNotice title="Unable to Load Questions" description={data.error} />
      ) : (
        <PracticeWorkspaceClient
          totalPublishedCount={data.totalPublishedCount}
          categories={data.categories}
          subjects={data.subjects}
          topics={data.topics}
          questions={data.questions}
          pagination={data.pagination}
          activeFilters={activeFilters}
        />
      )}
    </div>
  );
}

export default function PracticePage({
  searchParams,
}: PageProps<"/practice">) {
  return (
    <section className="py-10 sm:py-12">
      <Container>
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">
              Loading practice questions...
            </p>
          }
        >
          <PracticeContent searchParams={searchParams} />
        </Suspense>
      </Container>
    </section>
  );
}

