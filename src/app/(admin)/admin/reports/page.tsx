import { Suspense } from "react";
import type { Metadata } from "next";
import { requireAdminSession } from "@/lib/auth/session";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { StatusNotice } from "@/components/ui/status-notice";
import {
  ReportActionsClient,
  type AdminQuestionReportRow,
} from "@/components/admin/report-actions-client";

export const metadata: Metadata = {
  title: "Question Reports",
};

async function AdminReportsLoader() {
  await requireAdminSession("/admin/reports");
  const admin = createAdminSupabaseClient();

  if (!admin) {
    return (
      <StatusNotice
        title="Server Configuration Incomplete"
        description="Server database credentials are not configured."
      />
    );
  }

  const { data: reportRows, error } = await admin
    .from("question_reports")
    .select(
      "id, question_id, student_id, reason, details, status, admin_notes, created_at, resolved_at"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return (
      <StatusNotice
        title="Unable to Load Reports"
        description={error.message}
      />
    );
  }

  const questionIds = Array.from(
    new Set((reportRows ?? []).map((r) => r.question_id))
  );
  const studentIds = Array.from(
    new Set((reportRows ?? []).map((r) => r.student_id))
  );

  const [{ data: questions }, { data: profiles }] = await Promise.all([
    questionIds.length > 0
      ? admin
          .from("questions")
          .select("id, subject_id, question_text, correct_option")
          .in("id", questionIds)
      : Promise.resolve({ data: [] }),
    studentIds.length > 0
      ? admin.from("profiles").select("id, email").in("id", studentIds)
      : Promise.resolve({ data: [] }),
  ]);

  const subjectIds = Array.from(
    new Set((questions ?? []).map((q) => q.subject_id))
  );
  const { data: subjects } =
    subjectIds.length > 0
      ? await admin.from("subjects").select("id, name").in("id", subjectIds)
      : { data: [] };

  const qMap = new Map((questions ?? []).map((q) => [q.id, q]));
  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p.email]));
  const subjectMap = new Map((subjects ?? []).map((s) => [s.id, s.name]));

  const rows: AdminQuestionReportRow[] = (reportRows ?? []).map((r) => {
    const q = qMap.get(r.question_id);
    return {
      id: r.id,
      questionId: r.question_id,
      questionText: q?.question_text ?? "Question deleted or unavailable",
      correctOption: q?.correct_option ?? "?",
      subjectName: q
        ? subjectMap.get(q.subject_id) ?? "General"
        : "General",
      reporterEmail: profileMap.get(r.student_id) ?? r.student_id,
      reason: r.reason,
      details: r.details,
      status: r.status,
      adminNotes: r.admin_notes,
      createdAt: r.created_at,
      resolvedAt: r.resolved_at,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Student Question Reports
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Review flagged questions, add resolution notes, and track open vs
          resolved issues.
        </p>
      </div>

      <ReportActionsClient initialReports={rows} />
    </div>
  );
}

export default function AdminReportsPage() {
  return (
    <Suspense
      fallback={
        <p className="text-sm text-muted-foreground">
          Loading student question reports...
        </p>
      }
    >
      <AdminReportsLoader />
    </Suspense>
  );
}

