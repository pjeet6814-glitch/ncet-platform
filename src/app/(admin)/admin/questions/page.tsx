import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminSession } from "@/lib/auth/session";
import { loadAdminQuestionsData } from "@/lib/admin/service";
import { transitionQuestionWorkflowAction } from "@/lib/admin/actions";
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
import { CreateQuestionForm } from "@/components/admin/question-form";
import { BulkImportQuestionsForm } from "@/components/admin/bulk-import-form";
import { BulkSpreadsheetUpload } from "@/components/admin/bulk-spreadsheet-upload";

export const metadata: Metadata = {
  title: "Manage Question Bank",
};

async function AdminQuestionsContent({
  searchParams,
}: {
  searchParams: Promise<{
    subjectId?: string;
    verificationStatus?: string;
    publicationStatus?: string;
  }>;
}) {
  const [session, filters] = await Promise.all([
    requireAdminSession("/admin/questions"),
    searchParams,
  ]);
  if (!session.configured) return null;

  const data = await loadAdminQuestionsData(filters);
  if (!data) {
    return (
      <Container>
        <StatusNotice
          title="Service Role Key Missing"
          description="Set SUPABASE_SERVICE_ROLE_KEY in .env.local to manage the question bank."
        />
      </Container>
    );
  }

  const subjectMap = new Map(data.subjects.map((s) => [s.id, s.name]));
  const topicMap = new Map(data.topics.map((t) => [t.id, t.name]));

  return (
    <Container className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Manage Question Bank
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create MCQs as drafts, verify accuracy, approve them, and publish to
          examinations. Unapproved questions cannot be published.
        </p>
      </div>

      {data.error ? (
        <StatusNotice title="Database Query Error" description={data.error} />
      ) : null}

      {data.subjects.length === 0 ? (
        <StatusNotice
          title="Create a Subject First"
          description="Add at least one active subject under /admin/subjects before authoring questions."
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Draft New Question</CardTitle>
          <CardDescription>
            Every newly saved question starts as Draft and Unpublished.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateQuestionForm subjects={data.subjects} topics={data.topics} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Bulk Upload Questions (CSV / XLSX)</CardTitle>
          <CardDescription>
            Download a spreadsheet template, upload .csv or .xlsx question sets,
            preview validation checks and fix or skip rows inline before
            creating Draft items.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BulkSpreadsheetUpload />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Bulk Import PYQs / Questions (JSON)</CardTitle>
          <CardDescription>
            Import official NTA NCET response-sheet questions or verified question sets in JSON
            format. All imported items enter as Draft and Unpublished with required source
            citations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BulkImportQuestionsForm subjects={data.subjects} topics={data.topics} />
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-foreground">
            Question Bank ({data.questions.length})
          </h2>
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              { label: "All", href: "/admin/questions" },
              {
                label: "Draft",
                href: "/admin/questions?verificationStatus=draft",
              },
              {
                label: "Verified",
                href: "/admin/questions?verificationStatus=verified",
              },
              {
                label: "Approved",
                href: "/admin/questions?verificationStatus=approved",
              },
              {
                label: "Published",
                href: "/admin/questions?publicationStatus=published",
              },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="rounded-md border border-border bg-background px-3 py-1.5 font-medium text-muted-foreground hover:bg-surface hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>

        {data.questions.length === 0 ? (
          <StatusNotice
            title="No matching questions"
            description="No questions match the current filter criteria."
          />
        ) : (
          <div className="space-y-4">
            {data.questions.map((q) => (
              <Card key={q.id}>
                <CardHeader className="border-b border-border pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="primary">
                        {subjectMap.get(q.subject_id) ?? "Subject"}
                      </Badge>
                      {q.topic_id ? (
                        <Badge variant="outline">
                          {topicMap.get(q.topic_id) ?? "Topic"}
                        </Badge>
                      ) : null}
                      <Badge variant="neutral">{q.difficulty}</Badge>
                      <Badge variant="neutral">
                        Verify: {q.verification_status}
                      </Badge>
                      <Badge
                        variant={
                          q.publication_status === "published"
                            ? "primary"
                            : "outline"
                        }
                      >
                        {q.publication_status}
                      </Badge>
                    </div>
                    <span className="font-mono text-xs text-subtle-foreground">
                      Key: {q.correct_option}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-4">
                  <p className="whitespace-pre-line text-sm font-medium text-foreground">
                    {q.question_text}
                  </p>
                  <div className="grid gap-1.5 text-xs text-muted-foreground sm:grid-cols-2">
                    <p>A. {q.option_a}</p>
                    <p>B. {q.option_b}</p>
                    <p>C. {q.option_c}</p>
                    <p>D. {q.option_d}</p>
                  </div>
                  {q.source_reference ? (
                    <p className="text-xs text-subtle-foreground">
                      Source: {q.source_reference}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                    {q.verification_status === "draft" ? (
                      <form action={transitionQuestionWorkflowAction}>
                        <input type="hidden" name="questionId" value={q.id} />
                        <input type="hidden" name="action" value="verify" />
                        <Button type="submit" variant="outline" size="sm">
                          Mark Verified
                        </Button>
                      </form>
                    ) : null}

                    {q.verification_status === "verified" ? (
                      <form action={transitionQuestionWorkflowAction}>
                        <input type="hidden" name="questionId" value={q.id} />
                        <input type="hidden" name="action" value="approve" />
                        <Button type="submit" variant="primary" size="sm">
                          Approve Question
                        </Button>
                      </form>
                    ) : null}

                    {q.verification_status === "approved" &&
                    q.publication_status !== "published" ? (
                      <form action={transitionQuestionWorkflowAction}>
                        <input type="hidden" name="questionId" value={q.id} />
                        <input type="hidden" name="action" value="publish" />
                        <Button type="submit" variant="primary" size="sm">
                          Publish
                        </Button>
                      </form>
                    ) : null}

                    {q.publication_status === "published" ? (
                      <form action={transitionQuestionWorkflowAction}>
                        <input type="hidden" name="questionId" value={q.id} />
                        <input type="hidden" name="action" value="unpublish" />
                        <Button type="submit" variant="outline" size="sm">
                          Unpublish
                        </Button>
                      </form>
                    ) : null}

                    {q.verification_status !== "draft" ? (
                      <form action={transitionQuestionWorkflowAction}>
                        <input type="hidden" name="questionId" value={q.id} />
                        <input
                          type="hidden"
                          name="action"
                          value="return_to_draft"
                        />
                        <Button type="submit" variant="ghost" size="sm">
                          Return to Draft
                        </Button>
                      </form>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Container>
  );
}

export default function AdminQuestionsPage({
  searchParams,
}: PageProps<"/admin/questions">) {
  return (
    <Suspense
      fallback={
        <Container>
          <p className="text-sm text-muted-foreground">
            Loading question bank...
          </p>
        </Container>
      }
    >
      <AdminQuestionsContent searchParams={searchParams} />
    </Suspense>
  );
}
