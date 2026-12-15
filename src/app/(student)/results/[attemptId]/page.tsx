import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Clock,
  TrendingUp,
} from "lucide-react";
import { requireAuthenticatedSession } from "@/lib/auth/session";
import { formatDurationCompact } from "@/lib/exams/analytics";
import { loadAttemptResults } from "@/lib/exams/service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";
import { ResultsBreakdownClient } from "@/components/results/results-breakdown-client";

export const metadata: Metadata = {
  title: "Examination Results",
  description:
    "Server-verified score summary, section and topic analysis, time analytics, and detailed explanations.",
};

function formatSignedDelta(value: number, suffix = ""): string {
  if (value > 0) return `+${value}${suffix}`;
  return `${value}${suffix}`;
}

async function ResultsLoader({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const [{ attemptId }, session] = await Promise.all([
    params,
    requireAuthenticatedSession("/dashboard"),
  ]);

  if (!session.configured || !session.user) {
    return (
      <StatusNotice
        title="Supabase Environment Not Configured"
        description="Configure .env.local and apply database migrations to view examination results."
      />
    );
  }

  const loaded = await loadAttemptResults({
    attemptId,
    viewerId: session.user.id,
    allowAdmin: session.profile?.role === "admin",
  });

  if (!loaded.ok) {
    return (
      <div className="space-y-6">
        <StatusNotice title="Unable to Load Results" description={loaded.message} />
        <Button variant="outline" asChild>
          <Link href="/dashboard">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Dashboard
          </Link>
        </Button>
      </div>
    );
  }

  if (loaded.data.state === "in_progress") {
    redirect(`/exam/${loaded.data.attemptId}`);
  }

  const { result } = loaded.data;
  const { snapshot, cohort, previousComparison } = result;
  const weakTopics = snapshot.topics.filter((t) => t.isWeak);
  const primaryWeakTopic = weakTopics[0] ?? null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">{result.programCode}</Badge>
            <Badge variant="neutral">
              {result.status === "auto_submitted"
                ? "Auto-Submitted (Time Expired)"
                : "Submitted"}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {result.examTitle}
          </h1>
          <p className="text-sm text-muted-foreground">
            {result.submittedAt
              ? `Submitted on ${new Date(result.submittedAt).toLocaleString("en-IN")}`
              : "Finalized on server"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button variant="outline" asChild className="min-h-11">
            <Link href="/dashboard">Dashboard</Link>
          </Button>
          <Button variant="outline" asChild className="min-h-11">
            <Link href="/bookmarks">My Bookmarks</Link>
          </Button>
          <Button variant="primary" asChild className="min-h-11">
            <Link href="/mock-tests">Browse More Tests</Link>
          </Button>
        </div>
      </div>

      {/* Overall Score & Snapshot Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Score &amp; Percentage</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {snapshot.overall.score} / {snapshot.overall.maxScore}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs font-semibold text-primary">
            {snapshot.overall.percentage}% overall
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Percentile &amp; Rank</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {cohort.percentile !== null ? `${cohort.percentile}%ile` : "N/A"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            {cohort.percentile !== null && cohort.rank !== null
              ? `Rank #${cohort.rank} of ${cohort.cohortSize}`
              : `Shown at 30+ attempts (${cohort.cohortSize} so far)`}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Accuracy</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {snapshot.overall.accuracyPercent !== null
                ? `${snapshot.overall.accuracyPercent}%`
                : "N/A"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            Across {snapshot.overall.attemptedCount} attempted
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Correct</CardDescription>
            <CardTitle className="font-mono text-2xl text-emerald-700 dark:text-emerald-400">
              {snapshot.overall.correctCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            Out of {snapshot.overall.totalQuestions} questions
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Incorrect / Unattempted</CardDescription>
            <CardTitle className="font-mono text-2xl">
              <span className="text-red-700 dark:text-red-400">
                {snapshot.overall.incorrectCount}
              </span>
              <span className="mx-1 text-subtle-foreground">/</span>
              <span>{snapshot.overall.unansweredCount}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            Negative marks on incorrect only
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Time Taken</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {formatDurationCompact(snapshot.overall.totalTimeSeconds)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            Frozen server snapshot
          </CardContent>
        </Card>
      </div>

      {/* Section-Wise Breakdown Table + Bar Chart */}
      {snapshot.sections.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Section-Wise Breakdown</CardTitle>
              <CardDescription>
                Score, attempts, accuracy, and time spent per section.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-xs uppercase text-subtle-foreground">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Section</th>
                      <th className="py-2 pr-3 font-semibold">Score</th>
                      <th className="py-2 pr-3 font-semibold">Att</th>
                      <th className="py-2 pr-3 font-semibold">Cor</th>
                      <th className="py-2 pr-3 font-semibold">Inc</th>
                      <th className="py-2 pr-3 font-semibold">Acc</th>
                      <th className="py-2 font-semibold">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {snapshot.sections.map((sec) => (
                      <tr key={sec.label}>
                        <td className="py-2.5 pr-3 font-medium text-foreground">
                          {sec.label}
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-semibold">
                          {sec.score}/{sec.maxScore}
                        </td>
                        <td className="py-2.5 pr-3 font-mono">
                          {sec.attemptedCount}/{sec.totalQuestions}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-emerald-700 dark:text-emerald-400">
                          {sec.correctCount}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-red-700 dark:text-red-400">
                          {sec.incorrectCount}
                        </td>
                        <td className="py-2.5 pr-3 font-mono">
                          {sec.accuracyPercent !== null
                            ? `${sec.accuracyPercent}%`
                            : "N/A"}
                        </td>
                        <td className="py-2.5 font-mono text-xs text-muted-foreground">
                          {formatDurationCompact(sec.timeSpentSeconds)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle>Section Accuracy Chart</CardTitle>
              </div>
              <CardDescription>
                Visual accuracy comparison across test sections.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {snapshot.sections.map((sec) => {
                const width = sec.accuracyPercent ?? 0;
                return (
                  <div key={sec.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">
                        {sec.label}
                      </span>
                      <span className="font-mono text-muted-foreground">
                        {sec.accuracyPercent !== null
                          ? `${sec.accuracyPercent}% (${sec.avgTimeSeconds}s/Q)`
                          : `N/A (${sec.avgTimeSeconds}s/Q)`}
                      </span>
                    </div>
                    <div
                      className="h-3 overflow-hidden rounded-full bg-surface-muted"
                      role="progressbar"
                      aria-valuenow={width}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${sec.label} accuracy`}
                    >
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Topic-Wise Breakdown & Weak Topics (<50%) */}
      {snapshot.topics.length > 0 ? (
        <Card>
          <CardHeader className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Topic-Wise Breakdown</CardTitle>
              <CardDescription>
                Topics with accuracy below 50% are highlighted for targeted
                revision.
              </CardDescription>
            </div>
            {primaryWeakTopic ? (
              <Button variant="primary" size="sm" asChild className="min-h-11">
                <Link
                  href={`/practice?subjectId=${encodeURIComponent(
                    primaryWeakTopic.subjectId
                  )}&topicId=${encodeURIComponent(primaryWeakTopic.topicId)}`}
                >
                  Practice Weak Topics
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {snapshot.topics.map((topic) => (
                <div
                  key={topic.topicId}
                  className={`rounded-lg border p-4 ${
                    topic.isWeak
                      ? "border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20"
                      : "border-border bg-surface/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {topic.topicName}
                    </p>
                    {topic.isWeak ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        Weak
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {topic.correctCount}/{topic.attemptedCount} correct (
                      {topic.totalQuestions} total)
                    </span>
                    <span className="font-mono font-bold text-foreground">
                      {topic.accuracyPercent !== null
                        ? `${topic.accuracyPercent}%`
                        : "N/A"}
                    </span>
                  </div>
                  {topic.isWeak ? (
                    <Link
                      href={`/practice?subjectId=${encodeURIComponent(
                        topic.subjectId
                      )}&topicId=${encodeURIComponent(topic.topicId)}`}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      Practice this topic
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Time Analysis + Previous Attempt Comparison */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>Time Analysis &amp; Slowest 5 Questions</CardTitle>
            </div>
            <CardDescription>
              Average time per question by section and your longest-running
              questions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {snapshot.sections.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {snapshot.sections.map((s) => (
                  <span
                    key={s.label}
                    className="rounded border border-border bg-surface px-2.5 py-1 text-xs text-muted-foreground"
                  >
                    {s.label}:{" "}
                    <strong className="font-mono text-foreground">
                      {s.avgTimeSeconds}s/Q
                    </strong>
                  </span>
                ))}
              </div>
            ) : null}

            {snapshot.slowestQuestions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No per-question duration records captured for this attempt.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {snapshot.slowestQuestions.map((sq) => (
                  <li
                    key={sq.questionId}
                    className="flex items-start justify-between gap-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">
                        Q{sq.order} · {sq.sectionLabel}
                        {sq.topicName ? ` (${sq.topicName})` : ""}
                      </p>
                      <p className="truncate text-muted-foreground">
                        {sq.questionPreview}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        variant={
                          sq.isCorrect === true
                            ? "primary"
                            : sq.isCorrect === false
                              ? "outline"
                              : "neutral"
                        }
                      >
                        {sq.isCorrect === true
                          ? "Correct"
                          : sq.isCorrect === false
                            ? "Incorrect"
                            : "Skipped"}
                      </Badge>
                      <span className="font-mono font-bold text-foreground">
                        {formatDurationCompact(sq.timeSpentSeconds)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {previousComparison ? (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <TrendingUp
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                <CardTitle>Comparison With Previous Attempt</CardTitle>
              </div>
              <CardDescription>
                Compared against your prior attempt
                {previousComparison.previousSubmittedAt
                  ? ` on ${new Date(
                      previousComparison.previousSubmittedAt
                    ).toLocaleDateString("en-IN")}`
                  : ""}
                .
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-md border border-border bg-surface p-3">
                <p className="text-subtle-foreground">Score Change</p>
                <p className="mt-1 font-mono text-lg font-bold text-foreground">
                  {formatSignedDelta(previousComparison.scoreDelta)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Prev: {previousComparison.previousScore}
                </p>
              </div>
              <div className="rounded-md border border-border bg-surface p-3">
                <p className="text-subtle-foreground">Percentage Change</p>
                <p className="mt-1 font-mono text-lg font-bold text-foreground">
                  {formatSignedDelta(previousComparison.percentageDelta, "%")}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Prev: {previousComparison.previousPercentage}%
                </p>
              </div>
              <div className="rounded-md border border-border bg-surface p-3">
                <p className="text-subtle-foreground">Accuracy Change</p>
                <p className="mt-1 font-mono text-lg font-bold text-foreground">
                  {previousComparison.accuracyDelta !== null
                    ? formatSignedDelta(previousComparison.accuracyDelta, "%")
                    : "N/A"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Prev:{" "}
                  {previousComparison.previousAccuracyPercent !== null
                    ? `${previousComparison.previousAccuracyPercent}%`
                    : "N/A"}
                </p>
              </div>
              <div className="rounded-md border border-border bg-surface p-3">
                <p className="text-subtle-foreground">Time Difference</p>
                <p className="mt-1 font-mono text-lg font-bold text-foreground">
                  {previousComparison.timeDeltaSeconds > 0 ? "+" : ""}
                  {previousComparison.timeDeltaSeconds}s
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Prev:{" "}
                  {formatDurationCompact(previousComparison.previousTimeSeconds)}
                </p>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>

      <ResultsBreakdownClient
        attemptId={result.attemptId}
        examTitle={result.examTitle}
        questions={result.questions}
        initialBookmarks={result.bookmarks}
        hasIncorrect={result.incorrectCount > 0}
      />
    </div>
  );
}

export default function ResultsPage({
  params,
}: PageProps<"/results/[attemptId]">) {
  return (
    <section className="py-10 sm:py-12">
      <Container>
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">
              Loading examination results...
            </p>
          }
        >
          <ResultsLoader params={params} />
        </Suspense>
      </Container>
    </section>
  );
}
