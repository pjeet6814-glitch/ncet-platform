import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAuthenticatedSession } from "@/lib/auth/session";
import { loadAttemptWorkspace } from "@/lib/exams/service";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";
import { CbtExamClient } from "@/components/exam/cbt-exam-client";

export const metadata: Metadata = {
  title: "Examination Workspace",
  description: "Timed computer-based mock examination interface.",
};

async function ExamWorkspaceLoader({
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
      <Container className="py-12">
        <StatusNotice
          title="Supabase Environment Not Configured"
          description="Configure .env.local and apply database migrations to run timed examinations."
        />
      </Container>
    );
  }

  const loaded = await loadAttemptWorkspace({
    attemptId,
    studentId: session.user.id,
  });

  if (!loaded.ok) {
    return (
      <Container className="max-w-2xl space-y-6 py-12">
        <StatusNotice title="Unable to Open Examination" description={loaded.message} />
        <Button variant="outline" asChild>
          <Link href="/dashboard">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Dashboard
          </Link>
        </Button>
      </Container>
    );
  }

  if (loaded.data.state === "finalized") {
    redirect(`/results/${loaded.data.attemptId}`);
  }

  return <CbtExamClient workspace={loaded.data.workspace} />;
}

export default function ExamAttemptPage({
  params,
}: PageProps<"/exam/[attemptId]">) {
  return (
    <Suspense
      fallback={
        <Container className="py-12">
          <p className="text-sm text-muted-foreground">
            Loading examination workspace...
          </p>
        </Container>
      }
    >
      <ExamWorkspaceLoader params={params} />
    </Suspense>
  );
}

