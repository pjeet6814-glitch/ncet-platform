import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminSession } from "@/lib/auth/session";
import { loadAdminOverviewData } from "@/lib/admin/service";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  description: "Server-protected administrator overview.",
};

async function AdminOverviewContent() {
  const session = await requireAdminSession("/admin");
  if (!session.configured) {
    return null;
  }

  const overview = await loadAdminOverviewData();
  if (!overview) {
    return (
      <Container>
        <StatusNotice
          title="Service Role Key Missing"
          description="Set SUPABASE_SERVICE_ROLE_KEY in .env.local to enable administrative queries and content management."
        />
      </Container>
    );
  }

  const primaryCards = [
    {
      label: "Published / Total Exams",
      value: `${overview.examsPublished} / ${overview.examsTotal}`,
      href: "/admin/exams",
      linkLabel: "Manage exams",
    },
    {
      label: "Published / Total Questions",
      value: `${overview.questionsPublished} / ${overview.questionsTotal}`,
      href: "/admin/questions",
      linkLabel: "Manage question bank",
    },
    {
      label: "Subjects / Topics",
      value: `${overview.subjectsCount} / ${overview.topicsCount}`,
      href: "/admin/subjects",
      linkLabel: "Manage subjects & topics",
    },
    {
      label: "Students / Attempts",
      value: `${overview.studentsCount} / ${overview.attemptsCount}`,
      href: "/admin/students",
      linkLabel: "View registered students",
    },
  ];

  return (
    <Container className="space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">
          Administrator Console
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Platform Overview
        </h1>
        <p className="text-sm text-muted-foreground">
          Real PostgreSQL database counts across programs, question workflow
          stages, examinations, and student attempts.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {primaryCards.map((item) => (
          <Card key={item.label}>
            <CardHeader className="pb-2">
              <CardDescription>{item.label}</CardDescription>
              <CardTitle className="font-mono text-2xl">{item.value}</CardTitle>
            </CardHeader>
            <CardContent>
              <Link
                href={item.href}
                className="text-xs font-semibold text-primary hover:underline"
              >
                {item.linkLabel}
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Question Bank Editorial Pipeline</CardTitle>
          <CardDescription>
            Questions must move through Draft → Verified → Approved before they
            can be published.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-md border border-border bg-surface p-4">
              <p className="text-xs text-subtle-foreground">Draft</p>
              <p className="mt-1 font-mono text-xl font-bold text-foreground">
                {overview.questionsDraft}
              </p>
            </div>
            <div className="rounded-md border border-border bg-surface p-4">
              <p className="text-xs text-subtle-foreground">Verified</p>
              <p className="mt-1 font-mono text-xl font-bold text-foreground">
                {overview.questionsVerified}
              </p>
            </div>
            <div className="rounded-md border border-border bg-surface p-4">
              <p className="text-xs text-subtle-foreground">Approved</p>
              <p className="mt-1 font-mono text-xl font-bold text-foreground">
                {overview.questionsApproved}
              </p>
            </div>
            <div className="rounded-md border border-border bg-surface p-4">
              <p className="text-xs text-subtle-foreground">Published</p>
              <p className="mt-1 font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400">
                {overview.questionsPublished}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </Container>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <Container>
          <p className="text-sm text-muted-foreground">
            Loading admin overview...
          </p>
        </Container>
      }
    >
      <AdminOverviewContent />
    </Suspense>
  );
}
