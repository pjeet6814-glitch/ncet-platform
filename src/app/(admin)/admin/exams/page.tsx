import { Suspense } from "react";
import type { Metadata } from "next";
import { requireAdminSession } from "@/lib/auth/session";
import { loadAdminExamsData } from "@/lib/admin/service";
import {
  removeQuestionFromExamAction,
  updateExamPublicationAction,
} from "@/lib/admin/actions";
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
  AssignQuestionForm,
  CreateExamForm,
} from "@/components/admin/exam-builder-forms";

export const metadata: Metadata = {
  title: "Manage Examinations",
};

async function AdminExamsContent() {
  const session = await requireAdminSession("/admin/exams");
  if (!session.configured) return null;

  const data = await loadAdminExamsData();
  if (!data) {
    return (
      <Container>
        <StatusNotice
          title="Service Role Key Missing"
          description="Set SUPABASE_SERVICE_ROLE_KEY in .env.local to manage examinations and assign questions."
        />
      </Container>
    );
  }

  const programMap = new Map(data.programs.map((p) => [p.id, p.code]));
  const questionTextMap = new Map(
    data.approvedQuestions.map((q) => [q.id, q.question_text])
  );

  return (
    <Container className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Manage Examinations
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create full-length, subject-wise, or chapter-wise tests, assign
          approved questions, and publish examinations.
        </p>
      </div>

      {data.error ? (
        <StatusNotice title="Database Query Error" description={data.error} />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Create New Examination</CardTitle>
          <CardDescription>
            Examinations start as Unpublished until questions are assigned.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateExamForm
            programs={data.programs}
            subjects={data.subjects}
            topics={data.topics}
          />
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="text-lg font-bold text-foreground">
          Configured Examinations ({data.exams.length})
        </h2>

        {data.exams.length === 0 ? (
          <StatusNotice
            title="No examinations configured yet"
            description="Create an examination above, assign approved questions, and publish it to make it available in /mock-tests."
          />
        ) : (
          <div className="space-y-6">
            {data.exams.map((exam) => {
              const assigned = data.examQuestions.filter(
                (eq) => eq.exam_id === exam.id
              );
              const assignedIds = new Set(assigned.map((a) => a.question_id));
              const unassignedApproved = data.approvedQuestions.filter(
                (q) => !assignedIds.has(q.id)
              );

              return (
                <Card key={exam.id}>
                  <CardHeader className="border-b border-border pb-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="primary">
                            {programMap.get(exam.program_id) ?? "EXAM"}
                          </Badge>
                          <Badge variant="neutral">{exam.mode}</Badge>
                          <Badge
                            variant={
                              exam.publication_status === "published"
                                ? "primary"
                                : "outline"
                            }
                          >
                            {exam.publication_status}
                          </Badge>
                        </div>
                        <CardTitle>{exam.title}</CardTitle>
                        <CardDescription>
                          {exam.duration_minutes} mins · Planned:{" "}
                          {exam.total_questions} · Assigned: {assigned.length} ·
                          +{exam.positive_marks} / -{exam.negative_marks}
                        </CardDescription>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {exam.publication_status !== "published" ? (
                          <form action={updateExamPublicationAction}>
                            <input type="hidden" name="examId" value={exam.id} />
                            <input
                              type="hidden"
                              name="nextStatus"
                              value="published"
                            />
                            <Button
                              type="submit"
                              variant="primary"
                              size="sm"
                              disabled={assigned.length === 0}
                            >
                              Publish Exam
                            </Button>
                          </form>
                        ) : (
                          <form action={updateExamPublicationAction}>
                            <input type="hidden" name="examId" value={exam.id} />
                            <input
                              type="hidden"
                              name="nextStatus"
                              value="unpublished"
                            />
                            <Button type="submit" variant="outline" size="sm">
                              Unpublish
                            </Button>
                          </form>
                        )}
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-5 pt-5">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-subtle-foreground">
                        Assign Approved Question
                      </p>
                      <AssignQuestionForm
                        examId={exam.id}
                        approvedQuestions={unassignedApproved}
                      />
                    </div>

                    {assigned.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No questions assigned yet. Assign at least 1 approved
                        question before publishing.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-subtle-foreground">
                          Assigned Questions ({assigned.length})
                        </p>
                        <ul className="divide-y divide-border rounded-md border border-border">
                          {assigned.map((item) => (
                            <li
                              key={item.id}
                              className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                            >
                              <div className="min-w-0">
                                <span className="mr-2 font-mono text-xs font-bold text-primary">
                                  #{item.question_order}
                                </span>
                                {item.section_label ? (
                                  <span className="mr-2 rounded bg-surface px-1.5 py-0.5 text-xs text-muted-foreground">
                                    {item.section_label}
                                  </span>
                                ) : null}
                                <span className="text-foreground">
                                  {questionTextMap.get(item.question_id) ??
                                    item.question_id}
                                </span>
                              </div>
                              <form action={removeQuestionFromExamAction}>
                                <input
                                  type="hidden"
                                  name="examQuestionId"
                                  value={item.id}
                                />
                                <Button type="submit" variant="ghost" size="sm">
                                  Remove
                                </Button>
                              </form>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </Container>
  );
}

export default function AdminExamsPage() {
  return (
    <Suspense
      fallback={
        <Container>
          <p className="text-sm text-muted-foreground">
            Loading examinations...
          </p>
        </Container>
      }
    >
      <AdminExamsContent />
    </Suspense>
  );
}
