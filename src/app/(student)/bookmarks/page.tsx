import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAuthenticatedSession } from "@/lib/auth/session";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import { StatusNotice } from "@/components/ui/status-notice";
import {
  BookmarksClient,
  type BookmarkedQuestionItem,
} from "@/components/results/bookmarks-client";

export const metadata: Metadata = {
  title: "My Bookmarks",
  description:
    "Review your bookmarked NCET questions and personal revision notes.",
};

async function BookmarksLoader() {
  const session = await requireAuthenticatedSession("/bookmarks");
  if (!session.configured || !session.user) {
    return (
      <StatusNotice
        title="Supabase Environment Not Configured"
        description="Configure .env.local and apply database migrations to view bookmarks."
      />
    );
  }

  const admin = createAdminSupabaseClient();

  if (!admin) {
    return (
      <StatusNotice
        title="Server Configuration Incomplete"
        description="Server database credentials are not configured."
      />
    );
  }

  const { data: bookmarkRows, error: bmError } = await admin
    .from("question_bookmarks")
    .select("id, question_id, note, updated_at")
    .eq("student_id", session.user.id)
    .order("updated_at", { ascending: false });

  if (bmError) {
    return (
      <StatusNotice
        title="Unable to Load Bookmarks"
        description={bmError.message}
      />
    );
  }

  const questionIds = (bookmarkRows ?? []).map((b) => b.question_id);
  let items: BookmarkedQuestionItem[] = [];

  if (questionIds.length > 0) {
    const nowIso = new Date().toISOString();
    const [{ data: activeAttempts }, { data: questions }] = await Promise.all([
      admin
        .from("attempts")
        .select("id")
        .eq("student_id", session.user.id)
        .eq("status", "in_progress")
        .gt("expires_at", nowIso),
      admin
        .from("questions")
        .select(
          "id, subject_id, topic_id, difficulty, question_text, question_image_url, option_a, option_b, option_c, option_d, correct_option, explanation"
        )
        .in("id", questionIds),
    ]);

    const lockedIds = new Set<string>();
    const activeIds = (activeAttempts ?? []).map((a) => a.id);
    if (activeIds.length > 0) {
      const { data: activeResps } = await admin
        .from("responses")
        .select("question_id")
        .in("attempt_id", activeIds)
        .in("question_id", questionIds);
      for (const r of activeResps ?? []) {
        lockedIds.add(r.question_id);
      }
    }

    const subjectIds = Array.from(
      new Set((questions ?? []).map((q) => q.subject_id))
    );
    const topicIds = Array.from(
      new Set(
        (questions ?? [])
          .map((q) => q.topic_id)
          .filter((id): id is string => Boolean(id))
      )
    );

    const [{ data: subjects }, { data: topics }] = await Promise.all([
      subjectIds.length > 0
        ? admin.from("subjects").select("id, name").in("id", subjectIds)
        : Promise.resolve({ data: [] }),
      topicIds.length > 0
        ? admin.from("topics").select("id, name").in("id", topicIds)
        : Promise.resolve({ data: [] }),
    ]);

    const subjectMap = new Map((subjects ?? []).map((s) => [s.id, s.name]));
    const topicMap = new Map((topics ?? []).map((t) => [t.id, t.name]));
    const qMap = new Map((questions ?? []).map((q) => [q.id, q]));

    items = (bookmarkRows ?? []).flatMap((b) => {
      const q = qMap.get(b.question_id);
      if (!q) return [];
      const isLocked = lockedIds.has(q.id);
      return [
        {
          id: b.id,
          questionId: q.id,
          note: b.note,
          updatedAt: b.updated_at,
          subjectName: subjectMap.get(q.subject_id) ?? "General",
          topicName: q.topic_id ? topicMap.get(q.topic_id) ?? null : null,
          difficulty: q.difficulty,
          questionText: q.question_text,
          questionImageUrl: q.question_image_url,
          optionA: q.option_a,
          optionB: q.option_b,
          optionC: q.option_c,
          optionD: q.option_d,
          correctOption: isLocked ? null : q.correct_option,
          explanation: isLocked ? null : q.explanation,
          lockedInActiveAttempt: isLocked,
        },
      ];
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-1">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Dashboard
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            My Bookmarked Questions
          </h1>
          <p className="text-sm text-muted-foreground">
            Saved questions and personal revision notes across all submitted
            attempts.
          </p>
        </div>

        <Button variant="primary" asChild className="min-h-11">
          <Link href="/mock-tests">Browse Mock Tests</Link>
        </Button>
      </div>

      <BookmarksClient initialItems={items} />
    </div>
  );
}

export default function BookmarksPage() {
  return (
    <section className="py-10 sm:py-12">
      <Container>
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">
              Loading your bookmarked questions...
            </p>
          }
        >
          <BookmarksLoader />
        </Suspense>
      </Container>
    </section>
  );
}

