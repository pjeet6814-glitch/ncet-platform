import "server-only";
import { io } from "next/cache";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface StudentAttemptSummary {
  id: string;
  examId: string;
  examTitle: string;
  status: "in_progress" | "submitted" | "auto_submitted" | "expired";
  startedAt: string;
  expiresAt: string;
  isUnexpiredActive: boolean;
  submittedAt: string | null;
  score: number | null;
  maxScore: number | null;
  correctCount: number;
  incorrectCount: number;
  totalQuestions: number;
}

export interface SubjectPerformanceStat {
  subjectId: string;
  subjectName: string;
  answeredCount: number;
  correctCount: number;
  accuracyPercent: number;
}

export interface DashboardData {
  publishedExams: Array<{
    id: string;
    title: string;
    mode: string;
    durationMinutes: number;
    totalQuestions: number;
    activeAttemptId: string | null;
  }>;
  attempts: StudentAttemptSummary[];
  gradedCount: number;
  averagePercentage: number | null;
  bestPercentage: number | null;
  subjectPerformance: SubjectPerformanceStat[];
  announcements: Array<{
    id: string;
    title: string;
    body: string;
    publishedAt: string | null;
  }>;
  error: string | null;
}

/**
 * Loads strictly authentic student dashboard metrics, attempt history,
 * subject-level accuracy, published exams, and published announcements.
 */
export async function loadStudentDashboardData(
  studentId: string
): Promise<DashboardData> {
  await io();
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      publishedExams: [],
      attempts: [],
      gradedCount: 0,
      averagePercentage: null,
      bestPercentage: null,
      subjectPerformance: [],
      announcements: [],
      error: "Supabase is not configured.",
    };
  }

  const [examsResult, attemptsResult, announcementsResult] = await Promise.all([
    supabase
      .from("exams")
      .select("id, title, mode, duration_minutes, total_questions")
      .eq("publication_status", "published")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("attempts")
      .select(
        "id, exam_id, status, started_at, expires_at, submitted_at, score, max_score, correct_count, incorrect_count, total_questions, graded_at"
      )
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("announcements")
      .select("id, title, body, published_at")
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .limit(4),
  ]);

  const errorMessage =
    examsResult.error?.message ??
    attemptsResult.error?.message ??
    announcementsResult.error?.message ??
    null;

  const examIds = Array.from(
    new Set((attemptsResult.data ?? []).map((attempt) => attempt.exam_id))
  );
  const { data: attemptExams } =
    examIds.length > 0
      ? await supabase.from("exams").select("id, title").in("id", examIds)
      : { data: [] };

  const examTitleMap = new Map(
    (attemptExams ?? []).map((exam) => [exam.id, exam.title])
  );

  const nowMs = Date.now();
  const activeAttemptByExamId = new Map<string, string>();

  const attempts: StudentAttemptSummary[] = (attemptsResult.data ?? []).map(
    (row) => {
      const isUnexpiredActive =
        row.status === "in_progress" && Date.parse(row.expires_at) > nowMs;
      if (isUnexpiredActive && !activeAttemptByExamId.has(row.exam_id)) {
        activeAttemptByExamId.set(row.exam_id, row.id);
      }
      return {
        id: row.id,
        examId: row.exam_id,
        examTitle: examTitleMap.get(row.exam_id) ?? "Examination",
        status: row.status,
        startedAt: row.started_at,
        expiresAt: row.expires_at,
        isUnexpiredActive,
        submittedAt: row.submitted_at,
        score: row.score !== null ? Number(row.score) : null,
        maxScore: row.max_score !== null ? Number(row.max_score) : null,
        correctCount: row.correct_count,
        incorrectCount: row.incorrect_count,
        totalQuestions: row.total_questions,
      };
    }
  );

  const gradedPercentages = (attemptsResult.data ?? [])
    .filter(
      (a) =>
        a.graded_at !== null &&
        a.score !== null &&
        a.max_score !== null &&
        Number(a.max_score) > 0
    )
    .map((a) => (Number(a.score) / Number(a.max_score)) * 100);

  const averagePercentage =
    gradedPercentages.length > 0
      ? Math.round(
          (gradedPercentages.reduce((acc, val) => acc + val, 0) /
            gradedPercentages.length) *
            10
        ) / 10
      : null;

  const bestPercentage =
    gradedPercentages.length > 0
      ? Math.round(Math.max(...gradedPercentages) * 10) / 10
      : null;

  // Compute subject-wise accuracy from finalized, graded responses only
  const finalizedAttemptIds = (attemptsResult.data ?? [])
    .filter((a) => a.graded_at !== null)
    .map((a) => a.id);

  let subjectPerformance: SubjectPerformanceStat[] = [];
  const admin = createAdminSupabaseClient();

  if (finalizedAttemptIds.length > 0 && admin) {
    const { data: gradedResponses } = await admin
      .from("responses")
      .select("question_id, is_correct")
      .in("attempt_id", finalizedAttemptIds)
      .not("is_correct", "is", null);

    const questionIds = Array.from(
      new Set((gradedResponses ?? []).map((r) => r.question_id))
    );

    if (questionIds.length > 0) {
      const [{ data: questions }, { data: subjects }] = await Promise.all([
        admin
          .from("questions")
          .select("id, subject_id")
          .in("id", questionIds),
        admin.from("subjects").select("id, name"),
      ]);

      const qSubjectMap = new Map(
        (questions ?? []).map((q) => [q.id, q.subject_id])
      );
      const subjectNameMap = new Map(
        (subjects ?? []).map((s) => [s.id, s.name])
      );

      const accumulator = new Map<
        string,
        { answeredCount: number; correctCount: number }
      >();

      for (const resp of gradedResponses ?? []) {
        const subjectId = qSubjectMap.get(resp.question_id);
        if (!subjectId) continue;
        const current = accumulator.get(subjectId) ?? {
          answeredCount: 0,
          correctCount: 0,
        };
        current.answeredCount += 1;
        if (resp.is_correct === true) {
          current.correctCount += 1;
        }
        accumulator.set(subjectId, current);
      }

      subjectPerformance = Array.from(accumulator.entries()).map(
        ([subjectId, stat]) => ({
          subjectId,
          subjectName: subjectNameMap.get(subjectId) ?? "Subject",
          answeredCount: stat.answeredCount,
          correctCount: stat.correctCount,
          accuracyPercent: Math.round(
            (stat.correctCount / stat.answeredCount) * 100
          ),
        })
      );
    }
  }

  return {
    publishedExams: (examsResult.data ?? []).map((exam) => ({
      id: exam.id,
      title: exam.title,
      mode: exam.mode,
      durationMinutes: exam.duration_minutes,
      totalQuestions: exam.total_questions,
      activeAttemptId: activeAttemptByExamId.get(exam.id) ?? null,
    })),
    attempts,
    gradedCount: gradedPercentages.length,
    averagePercentage,
    bestPercentage,
    subjectPerformance,
    announcements: (announcementsResult.data ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      publishedAt: item.published_at,
    })),
    error: errorMessage,
  };
}

