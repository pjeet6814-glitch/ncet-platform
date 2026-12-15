import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  BookOpen,
  ClipboardList,
  Megaphone,
  Shield,
} from "lucide-react";
import { requireAuthenticatedSession } from "@/lib/auth/session";
import { loadStudentDashboardData } from "@/lib/student/dashboard";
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
import {
  ThemePalettePanel,
  ThemePreferenceSelector,
} from "@/components/theme/theme-toggle";

export const metadata: Metadata = {
  title: "Student Dashboard",
  description:
    "Personalized NCET student dashboard with available mock tests, attempt history, and verified performance metrics.",
};

async function DashboardContent() {
  const session = await requireAuthenticatedSession("/dashboard");

  if (!session.configured || !session.user) {
    return (
      <StatusNotice
        title="Supabase Environment Not Configured"
        description="Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local and apply the database migrations to enable your student dashboard."
      />
    );
  }

  const dashboard = await loadStudentDashboardData(session.user.id);
  const displayName =
    session.profile?.full_name.trim() || session.user.email || "Student";

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="primary">
              {session.profile?.role === "admin"
                ? "Administrator"
                : "Student Account"}
            </Badge>
            <span className="font-mono text-xs text-subtle-foreground">
              Target: {session.profile?.target_exam_code ?? "NCET"}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Welcome, {displayName}
          </h1>
          <p className="text-sm text-muted-foreground">{session.user.email}</p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {session.profile?.role === "admin" ? (
            <Button variant="outline" asChild>
              <Link href="/admin">
                <Shield className="h-4 w-4" aria-hidden="true" />
                Open Admin Console
              </Link>
            </Button>
          ) : null}
          <Button variant="outline" asChild className="min-h-11">
            <Link href="/bookmarks">
              <Bookmark className="h-4 w-4" aria-hidden="true" />
              My Bookmarks
            </Link>
          </Button>
          <Button variant="outline" asChild className="min-h-11">
            <Link href="/practice">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Practice by Topic
            </Link>
          </Button>
          <Button variant="primary" asChild>
            <Link href="/mock-tests">
              Browse Mock Tests
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {session.error || dashboard.error ? (
        <StatusNotice
          title="Database Query Warning"
          description={
            session.error ??
            dashboard.error ??
            "Unable to load all dashboard records."
          }
        />
      ) : null}

      {/* Strictly authentic student metrics: empty/N/A when no attempts exist */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Attempts</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {dashboard.attempts.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            Recorded in your verified account
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Completed &amp; Graded</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {dashboard.gradedCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            Evaluated on the server
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Average Percentage</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {dashboard.averagePercentage !== null
                ? `${dashboard.averagePercentage}%`
                : "N/A"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            {dashboard.gradedCount > 0
              ? `Across ${dashboard.gradedCount} graded test(s)`
              : "Available after first graded test"}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Best Percentage</CardDescription>
            <CardTitle className="font-mono text-2xl">
              {dashboard.bestPercentage !== null
                ? `${dashboard.bestPercentage}%`
                : "N/A"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-subtle-foreground">
            Highest verified attempt percentage
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>Test History</CardTitle>
            </div>
            <CardDescription>
              Your recent examination sessions and server-verified scores.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {dashboard.attempts.length === 0 ? (
              <div className="rounded-md border border-dashed border-border-strong bg-surface p-6 text-center">
                <p className="text-sm font-medium text-foreground">
                  No tests attempted yet. Start your first mock test to see your
                  performance here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {dashboard.attempts.map((attempt) => {
                  const destination =
                    attempt.isUnexpiredActive
                      ? `/exam/${attempt.id}`
                      : `/results/${attempt.id}`;
                  return (
                    <li
                      key={attempt.id}
                      className="flex items-center justify-between gap-4 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {attempt.examTitle}
                        </p>
                        <p className="text-xs text-subtle-foreground">
                          {attempt.isUnexpiredActive
                            ? "in_progress"
                            : attempt.status === "in_progress"
                              ? "expired"
                              : attempt.status}{" "}
                          ·{" "}
                          {new Date(attempt.startedAt).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="font-mono text-xs font-semibold text-foreground">
                          {attempt.score !== null && attempt.maxScore !== null
                            ? `${attempt.score} / ${attempt.maxScore}`
                            : attempt.isUnexpiredActive
                              ? "In Progress"
                              : "Auto-Submit Pending"}
                        </span>
                        <Button
                          variant={attempt.isUnexpiredActive ? "primary" : "outline"}
                          size="sm"
                          asChild
                          className="min-h-11"
                        >
                          <Link href={destination}>
                            {attempt.isUnexpiredActive
                              ? "Resume Test"
                              : "Review"}
                          </Link>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>Subject-Wise Accuracy</CardTitle>
            </div>
            <CardDescription>
              Accuracy computed strictly from your graded responses.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {dashboard.subjectPerformance.length === 0 ? (
              <div className="rounded-md border border-dashed border-border-strong bg-surface p-6 text-center">
                <p className="text-sm font-medium text-foreground">
                  No subject statistics available yet.
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Complete and submit a mock test to view your subject-level
                  accuracy.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {dashboard.subjectPerformance.map((stat) => (
                  <li key={stat.subjectId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-foreground">
                        {stat.subjectName}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {stat.correctCount}/{stat.answeredCount} (
                        {stat.accuracyPercent}%)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full bg-primary"
                        style={{ width: `${stat.accuracyPercent}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>Available Mock Tests</CardTitle>
            </div>
            <CardDescription>
              Published examinations available to start right now.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {dashboard.publishedExams.length === 0 ? (
              <div className="rounded-md border border-dashed border-border-strong bg-surface p-6 text-center">
                <p className="text-sm font-medium text-foreground">
                  No published mock tests available yet.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {dashboard.publishedExams.map((exam) => (
                  <li
                    key={exam.id}
                    className="flex items-center justify-between gap-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-foreground">{exam.title}</p>
                      <p className="text-xs text-subtle-foreground">
                        {exam.totalQuestions} questions · {exam.durationMinutes}{" "}
                        mins
                      </p>
                    </div>
                    <Button
                      variant={exam.activeAttemptId ? "primary" : "outline"}
                      size="sm"
                      asChild
                      className="min-h-11"
                    >
                      <Link
                        href={
                          exam.activeAttemptId
                            ? `/exam/${exam.activeAttemptId}`
                            : `/mock-tests/${exam.id}`
                        }
                      >
                        {exam.activeAttemptId ? "Resume Test" : "Open"}
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>Announcements</CardTitle>
            </div>
            <CardDescription>
              Published examination notices and platform updates.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {dashboard.announcements.length === 0 ? (
              <div className="rounded-md border border-dashed border-border-strong bg-surface p-6 text-center">
                <p className="text-sm font-medium text-foreground">
                  No announcements published at this time.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {dashboard.announcements.map((item) => (
                  <li key={item.id} className="space-y-1 py-3">
                    <p className="text-sm font-semibold text-foreground">
                      {item.title}
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {item.body}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <CardTitle>Display Settings</CardTitle>
            <CardDescription>
              Choose Light, Dark, or System mode and customize your color
              palette.
            </CardDescription>
          </div>
          <ThemePreferenceSelector />
        </CardHeader>
        <CardContent>
          <ThemePalettePanel />
        </CardContent>
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <section className="py-10 sm:py-12">
      <Container>
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">
              Loading your dashboard...
            </p>
          }
        >
          <DashboardContent />
        </Suspense>
      </Container>
    </section>
  );
}
