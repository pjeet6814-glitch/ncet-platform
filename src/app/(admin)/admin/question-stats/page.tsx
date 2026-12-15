import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, BarChart3, Flag } from "lucide-react";
import { requireAdminSession } from "@/lib/auth/session";
import { loadAdminQuestionStats } from "@/lib/admin/service";
import { formatDurationCompact } from "@/lib/exams/analytics";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusNotice } from "@/components/ui/status-notice";

export const metadata: Metadata = {
  title: "Question Statistics & Flags",
};

async function QuestionStatsLoader({
  searchParams,
}: {
  searchParams: Promise<{ flaggedOnly?: string }>;
}) {
  await requireAdminSession("/admin/question-stats");
  const resolved = await searchParams;
  const flaggedOnly = resolved.flaggedOnly === "1";

  const data = await loadAdminQuestionStats();
  if (!data) {
    return (
      <StatusNotice
        title="Server Configuration Incomplete"
        description="Server database credentials are not configured."
      />
    );
  }

  const flaggedCount = data.rows.filter((r) => r.flagReasons.length > 0).length;
  const visibleRows = flaggedOnly
    ? data.rows.filter((r) => r.flagReasons.length > 0)
    : data.rows.filter(
        (r) => r.attemptsCount > 0 || r.totalReportsCount > 0
      );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Question Performance &amp; Quality Flags
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tracks finalized attempt counts, % correct, average time spent, and
            student reports. Questions with &gt;90% incorrect responses or 3+
            reports are automatically flagged.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant={!flaggedOnly ? "primary" : "outline"}
            size="sm"
            asChild
            className="min-h-11"
          >
            <Link href="/admin/question-stats">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              Active / Reported ({data.rows.filter((r) => r.attemptsCount > 0 || r.totalReportsCount > 0).length})
            </Link>
          </Button>
          <Button
            variant={flaggedOnly ? "primary" : "outline"}
            size="sm"
            asChild
            className="min-h-11"
          >
            <Link href="/admin/question-stats?flaggedOnly=1">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Flagged Only ({flaggedCount})
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild className="min-h-11">
            <Link href="/admin/reports">
              <Flag className="h-4 w-4" aria-hidden="true" />
              Open Report Queue
            </Link>
          </Button>
        </div>
      </div>

      {data.error ? (
        <StatusNotice title="Database Query Error" description={data.error} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Questions Tracked</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {data.rows.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Questions with Attempt Data</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {data.rows.filter((r) => r.attemptsCount > 0).length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Flagged Questions</CardDescription>
            <CardTitle className="font-mono text-2xl text-destructive">
              {flaggedCount}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {flaggedOnly ? "Flagged Questions" : "Question Statistics"}
          </CardTitle>
          <CardDescription>
            {flaggedOnly
              ? "Showing only items exceeding 90% incorrect rate or 3+ student reports."
              : "Showing all questions that have at least one finalized attempt or student report."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {visibleRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {flaggedOnly
                ? "No questions currently meet the automatic quality flag criteria."
                : "No submitted attempt responses or reports recorded yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2.5 pr-4 font-semibold">Question &amp; Subject</th>
                    <th className="py-2.5 pr-4 font-semibold">Attempts</th>
                    <th className="py-2.5 pr-4 font-semibold">% Correct</th>
                    <th className="py-2.5 pr-4 font-semibold">Avg Time</th>
                    <th className="py-2.5 pr-4 font-semibold">Reports</th>
                    <th className="py-2.5 font-semibold">Quality Flags</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleRows.map((row) => (
                    <tr
                      key={row.questionId}
                      className={
                        row.flagReasons.length > 0 ? "bg-destructive/5" : ""
                      }
                    >
                      <td className="max-w-md py-3 pr-4">
                        <div className="mb-1 flex flex-wrap gap-1.5">
                          <Badge variant="outline">{row.subjectName}</Badge>
                          {row.topicName ? (
                            <Badge variant="neutral">{row.topicName}</Badge>
                          ) : null}
                          <Badge variant="neutral" className="capitalize">
                            {row.publicationStatus}
                          </Badge>
                        </div>
                        <p className="line-clamp-2 text-xs text-foreground">
                          {row.questionText}
                        </p>
                      </td>
                      <td className="py-3 pr-4 font-mono font-medium">
                        {row.attemptsCount} ({row.answeredCount} answered)
                      </td>
                      <td className="py-3 pr-4 font-mono font-semibold">
                        {row.pctCorrect !== null ? `${row.pctCorrect}%` : "N/A"}
                      </td>
                      <td className="py-3 pr-4 font-mono">
                        {row.avgTimeSeconds !== null
                          ? formatDurationCompact(row.avgTimeSeconds)
                          : "N/A"}
                      </td>
                      <td className="py-3 pr-4 font-mono">
                        {row.totalReportsCount}{" "}
                        {row.openReportsCount > 0 ? (
                          <span className="text-destructive">
                            ({row.openReportsCount} open)
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3">
                        {row.flagReasons.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {row.flagReasons.map((reason) => (
                              <Badge
                                key={reason}
                                variant="outline"
                                className="border-destructive/40 bg-destructive/10 text-destructive"
                              >
                                {reason}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Healthy
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminQuestionStatsPage({
  searchParams,
}: PageProps<"/admin/question-stats">) {
  return (
    <Suspense
      fallback={
        <p className="text-sm text-muted-foreground">
          Loading question statistics...
        </p>
      }
    >
      <QuestionStatsLoader searchParams={searchParams} />
    </Suspense>
  );
}

