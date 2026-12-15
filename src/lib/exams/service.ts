import "server-only";
import { io } from "next/cache";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { gradeExamResponses } from "@/lib/exams/grading";
import {
  deriveQuestionVisitStatus,
  type AnswerOption,
} from "@/lib/exams/palette";
import {
  buildResultSnapshot,
  computeAttemptComparison,
  computePercentileRank,
  type PreviousAttemptComparison,
  type ResultSnapshot,
} from "@/lib/exams/analytics";
import {
  parseSectionConfigs,
  type ExamSectionConfig,
} from "@/lib/exams/sections";
import type { SaveResponsePayload } from "@/lib/exams/schemas";
import type { Json } from "@/types/database";
import type { QuestionVisitStatus } from "@/types/exam";

export interface ClientExamQuestion {
  questionId: string;
  order: number;
  sectionLabel: string;
  questionText: string;
  questionTextHi: string | null;
  questionImageUrl: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  optionAHi: string | null;
  optionBHi: string | null;
  optionCHi: string | null;
  optionDHi: string | null;
  positiveMarks: number;
  negativeMarks: number;
  selectedOption: AnswerOption | null;
  isMarkedForReview: boolean;
  visitStatus: QuestionVisitStatus;
  timeSpentSeconds: number;
}

export interface AttemptWorkspacePayload {
  attemptId: string;
  examId: string;
  examTitle: string;
  programCode: string;
  candidateName: string;
  durationMinutes: number;
  startedAt: string;
  expiresAt: string;
  serverNowIso: string;
  lastQuestionIndex: number;
  sectionConfigs: ExamSectionConfig[];
  questions: ClientExamQuestion[];
}

export interface ResultQuestionBreakdown {
  questionId: string;
  order: number;
  sectionLabel: string;
  subjectId: string;
  topicId: string | null;
  topicName: string | null;
  difficulty: "easy" | "medium" | "hard";
  questionText: string;
  questionTextHi: string | null;
  questionImageUrl: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  optionAHi: string | null;
  optionBHi: string | null;
  optionCHi: string | null;
  optionDHi: string | null;
  selectedOption: AnswerOption | null;
  correctOption: AnswerOption;
  explanation: string;
  isCorrect: boolean | null;
  isMarkedForReview: boolean;
  visitStatus: QuestionVisitStatus;
  timeSpentSeconds: number;
  marksAwarded: number;
  positiveMarks: number;
  negativeMarks: number;
}

export interface AttemptResultPayload {
  attemptId: string;
  examId: string;
  examTitle: string;
  programCode: string;
  status: "submitted" | "auto_submitted" | "expired";
  startedAt: string;
  submittedAt: string | null;
  score: number;
  maxScore: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  totalQuestions: number;
  snapshot: ResultSnapshot;
  cohort: {
    percentile: number | null;
    rank: number | null;
    cohortSize: number;
  };
  previousComparison: PreviousAttemptComparison | null;
  bookmarks: Record<string, string>;
  questions: ResultQuestionBreakdown[];
}

type ServiceErrorCode =
  | "NOT_CONFIGURED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "EXAM_UNAVAILABLE"
  | "NO_QUESTIONS"
  | "ATTEMPT_EXPIRED"
  | "ATTEMPT_ALREADY_SUBMITTED"
  | "INVALID_QUESTION"
  | "DATABASE_ERROR";

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ServiceErrorCode; message: string };

/**
 * Starts a new server-timed examination attempt or resumes an active unexpired one.
 * Automatically finalizes any stale expired attempt for the same exam first.
 */
export async function startOrResumeAttempt(params: {
  examId: string;
  studentId: string;
}): Promise<ServiceResult<{ attemptId: string; resumed: boolean }>> {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      message:
        "Server database credentials (SUPABASE_SERVICE_ROLE_KEY) are not configured.",
    };
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, is_active")
    .eq("id", params.studentId)
    .maybeSingle();

  if (profileError || !profile || !profile.is_active) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Active student profile is required to start an examination.",
    };
  }

  const { data: existingAttempts } = await admin
    .from("attempts")
    .select("id, status, expires_at")
    .eq("exam_id", params.examId)
    .eq("student_id", params.studentId)
    .eq("status", "in_progress")
    .order("created_at", { ascending: false });

  const nowMs = Date.now();
  for (const existing of existingAttempts ?? []) {
    if (Date.parse(existing.expires_at) > nowMs) {
      return {
        ok: true,
        data: { attemptId: existing.id, resumed: true },
      };
    }
    // Expired in-progress attempt found: finalize it on the server before creating a new one
    await finalizeAndGradeAttempt({
      attemptId: existing.id,
      studentId: params.studentId,
      reason: "auto_submitted",
    });
  }

  const { data: exam, error: examError } = await admin
    .from("exams")
    .select(
      "id, duration_minutes, publication_status, starts_at, ends_at"
    )
    .eq("id", params.examId)
    .maybeSingle();

  if (examError) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to verify examination configuration.",
    };
  }

  if (!exam || exam.publication_status !== "published") {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Published examination not found.",
    };
  }

  if (exam.starts_at && nowMs < Date.parse(exam.starts_at)) {
    return {
      ok: false,
      code: "EXAM_UNAVAILABLE",
      message: "This examination window has not opened yet.",
    };
  }

  if (exam.ends_at && nowMs > Date.parse(exam.ends_at)) {
    return {
      ok: false,
      code: "EXAM_UNAVAILABLE",
      message: "This examination window has closed.",
    };
  }

  const { data: examQuestions, error: eqError } = await admin
    .from("exam_questions")
    .select("question_id, question_order")
    .eq("exam_id", exam.id)
    .order("question_order", { ascending: true });

  if (eqError) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to load examination questions.",
    };
  }

  if (!examQuestions || examQuestions.length === 0) {
    return {
      ok: false,
      code: "NO_QUESTIONS",
      message:
        "This examination does not have assigned questions yet and cannot be started.",
    };
  }

  const startedAt = new Date();
  const expiresAt = new Date(
    startedAt.getTime() + exam.duration_minutes * 60_000
  );

  const { data: createdAttempt, error: createError } = await admin
    .from("attempts")
    .insert({
      exam_id: exam.id,
      student_id: params.studentId,
      status: "in_progress",
      started_at: startedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
      total_questions: examQuestions.length,
    })
    .select("id")
    .single();

  if (createError || !createdAttempt) {
    // Handle concurrent click hitting unique partial index (one active attempt per student per exam)
    if (createError?.code === "23505") {
      const { data: raceActive } = await admin
        .from("attempts")
        .select("id")
        .eq("exam_id", exam.id)
        .eq("student_id", params.studentId)
        .eq("status", "in_progress")
        .maybeSingle();
      if (raceActive) {
        return {
          ok: true,
          data: { attemptId: raceActive.id, resumed: true },
        };
      }
    }
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to create examination attempt.",
    };
  }

  const initialResponses = examQuestions.map((item) => ({
    attempt_id: createdAttempt.id,
    question_id: item.question_id,
    selected_option: null,
    visit_status: "not_visited" as const,
    is_marked_for_review: false,
  }));

  const { error: seedError } = await admin
    .from("responses")
    .insert(initialResponses);

  if (seedError) {
    // Clean up orphaned attempt so no broken session remains
    await admin.from("attempts").delete().eq("id", createdAttempt.id);
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to initialize question responses for this attempt.",
    };
  }

  return {
    ok: true,
    data: { attemptId: createdAttempt.id, resumed: false },
  };
}

/**
 * Loads an active CBT workspace on the server WITHOUT exposing correct_option or explanation.
 * Automatically finalizes expired attempts and signals redirect to /results/[attemptId].
 */
export async function loadAttemptWorkspace(params: {
  attemptId: string;
  studentId: string;
}): Promise<
  ServiceResult<
    | { state: "finalized"; attemptId: string }
    | { state: "active"; workspace: AttemptWorkspacePayload }
  >
> {
  await io();
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      message:
        "Server database credentials (SUPABASE_SERVICE_ROLE_KEY) are not configured.",
    };
  }

  const { data: attempt, error: attemptError } = await admin
    .from("attempts")
    .select(
      "id, exam_id, student_id, status, started_at, expires_at, last_question_index"
    )
    .eq("id", params.attemptId)
    .maybeSingle();

  if (attemptError) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to load attempt record.",
    };
  }

  if (!attempt) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Examination attempt not found.",
    };
  }

  if (attempt.student_id !== params.studentId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You do not have permission to access this examination attempt.",
    };
  }

  if (attempt.status !== "in_progress") {
    return {
      ok: true,
      data: { state: "finalized", attemptId: attempt.id },
    };
  }

  const nowMs = Date.now();
  if (nowMs >= Date.parse(attempt.expires_at)) {
    await finalizeAndGradeAttempt({
      attemptId: attempt.id,
      studentId: params.studentId,
      reason: "auto_submitted",
    });
    return {
      ok: true,
      data: { state: "finalized", attemptId: attempt.id },
    };
  }

  const [examResult, examQuestionsResult, responsesResult, profileResult] =
    await Promise.all([
      admin
        .from("exams")
        .select(
          "id, title, program_id, duration_minutes, positive_marks, negative_marks, section_configs"
        )
        .eq("id", attempt.exam_id)
        .single(),
      admin
        .from("exam_questions")
        .select(
          "question_id, question_order, section_label, positive_marks_override, negative_marks_override"
        )
        .eq("exam_id", attempt.exam_id)
        .order("question_order", { ascending: true }),
      admin
        .from("responses")
        .select(
          "question_id, selected_option, visit_status, is_marked_for_review, time_spent_seconds"
        )
        .eq("attempt_id", attempt.id),
      admin
        .from("profiles")
        .select("full_name, email")
        .eq("id", attempt.student_id)
        .maybeSingle(),
    ]);

  if (examResult.error || !examResult.data || examQuestionsResult.error) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to load examination questions.",
    };
  }

  const exam = examResult.data;
  const questionIds = (examQuestionsResult.data ?? []).map((eq) => eq.question_id);

  // Explicit column projection: NEVER select correct_option or explanation here.
  const [programResult, questionsResult] = await Promise.all([
    admin
      .from("exam_programs")
      .select("code")
      .eq("id", exam.program_id)
      .maybeSingle(),
    questionIds.length > 0
      ? admin
          .from("questions")
          .select(
            "id, question_text, question_text_hi, question_image_url, option_a, option_b, option_c, option_d, option_a_hi, option_b_hi, option_c_hi, option_d_hi"
          )
          .in("id", questionIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (questionsResult.error) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to load question stems.",
    };
  }

  const questionMap = new Map(
    (questionsResult.data ?? []).map((q) => [q.id, q])
  );
  const responseMap = new Map(
    (responsesResult.data ?? []).map((r) => [r.question_id, r])
  );

  const clientQuestions: ClientExamQuestion[] = [];
  for (const eq of examQuestionsResult.data ?? []) {
    const q = questionMap.get(eq.question_id);
    if (!q) continue;

    const saved = responseMap.get(eq.question_id);
    clientQuestions.push({
      questionId: q.id,
      order: eq.question_order,
      sectionLabel: eq.section_label,
      questionText: q.question_text,
      questionTextHi: q.question_text_hi ?? null,
      questionImageUrl: q.question_image_url,
      optionA: q.option_a,
      optionB: q.option_b,
      optionC: q.option_c,
      optionD: q.option_d,
      optionAHi: q.option_a_hi ?? null,
      optionBHi: q.option_b_hi ?? null,
      optionCHi: q.option_c_hi ?? null,
      optionDHi: q.option_d_hi ?? null,
      positiveMarks:
        eq.positive_marks_override !== null
          ? Number(eq.positive_marks_override)
          : Number(exam.positive_marks),
      negativeMarks:
        eq.negative_marks_override !== null
          ? Number(eq.negative_marks_override)
          : Number(exam.negative_marks),
      selectedOption: saved?.selected_option ?? null,
      isMarkedForReview: saved?.is_marked_for_review ?? false,
      visitStatus: saved?.visit_status ?? "not_visited",
      timeSpentSeconds: saved?.time_spent_seconds ?? 0,
    });
  }

  const candidateName =
    profileResult.data?.full_name?.trim() ||
    profileResult.data?.email ||
    "Candidate";

  const clampedLastIndex = Math.min(
    Math.max(0, attempt.last_question_index ?? 0),
    Math.max(0, clientQuestions.length - 1)
  );

  return {
    ok: true,
    data: {
      state: "active",
      workspace: {
        attemptId: attempt.id,
        examId: exam.id,
        examTitle: exam.title,
        programCode: programResult.data?.code ?? "NCET",
        candidateName,
        durationMinutes: exam.duration_minutes,
        startedAt: attempt.started_at,
        expiresAt: attempt.expires_at,
        serverNowIso: new Date().toISOString(),
        lastQuestionIndex: clampedLastIndex,
        sectionConfigs: parseSectionConfigs(exam.section_configs),
        questions: clientQuestions,
      },
    },
  };
}

/**
 * Persists a single question response on the server after verifying ownership,
 * exam membership, and server-side deadline.
 */
export async function saveAttemptResponse(params: {
  attemptId: string;
  studentId: string;
  payload: SaveResponsePayload;
}): Promise<ServiceResult<{ visitStatus: QuestionVisitStatus; savedAt: string }>> {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      message: "Server database credentials are not configured.",
    };
  }

  const { data: attempt, error: attemptError } = await admin
    .from("attempts")
    .select("id, exam_id, student_id, status, started_at, expires_at")
    .eq("id", params.attemptId)
    .maybeSingle();

  if (attemptError) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to verify attempt state.",
    };
  }

  if (!attempt) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Examination attempt not found.",
    };
  }

  if (attempt.student_id !== params.studentId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You do not own this examination attempt.",
    };
  }

  if (attempt.status !== "in_progress") {
    return {
      ok: false,
      code: "ATTEMPT_ALREADY_SUBMITTED",
      message: "This examination attempt has already been submitted.",
    };
  }

  if (Date.now() > Date.parse(attempt.expires_at)) {
    await finalizeAndGradeAttempt({
      attemptId: attempt.id,
      studentId: params.studentId,
      reason: "auto_submitted",
    });
    return {
      ok: false,
      code: "ATTEMPT_EXPIRED",
      message: "Time has expired. Your attempt has been automatically submitted.",
    };
  }

  const { data: examQuestion } = await admin
    .from("exam_questions")
    .select("id")
    .eq("exam_id", attempt.exam_id)
    .eq("question_id", params.payload.questionId)
    .maybeSingle();

  if (!examQuestion) {
    return {
      ok: false,
      code: "INVALID_QUESTION",
      message: "Question does not belong to this examination.",
    };
  }

  const { data: existingResponse } = await admin
    .from("responses")
    .select("time_spent_seconds")
    .eq("attempt_id", attempt.id)
    .eq("question_id", params.payload.questionId)
    .maybeSingle();

  const nextTimeSpent =
    (existingResponse?.time_spent_seconds ?? 0) +
    (params.payload.timeSpentSecondsDelta ?? 0);

  const visitStatus = deriveQuestionVisitStatus({
    visited: params.payload.visited,
    selectedOption: params.payload.selectedOption,
    isMarkedForReview: params.payload.isMarkedForReview,
  });

  const savedAt = new Date().toISOString();

  const { error: upsertError } = await admin.from("responses").upsert(
    {
      attempt_id: attempt.id,
      question_id: params.payload.questionId,
      selected_option: params.payload.selectedOption,
      is_marked_for_review: params.payload.isMarkedForReview,
      visit_status: visitStatus,
      time_spent_seconds: nextTimeSpent,
      answered_at: params.payload.selectedOption ? savedAt : null,
    },
    { onConflict: "attempt_id,question_id" }
  );

  if (upsertError) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Failed to save response to the database.",
    };
  }

  if (params.payload.lastQuestionIndex !== undefined) {
    await admin
      .from("attempts")
      .update({ last_question_index: params.payload.lastQuestionIndex })
      .eq("id", attempt.id)
      .eq("status", "in_progress");
  }

  return {
    ok: true,
    data: { visitStatus, savedAt },
  };
}

/**
 * Re-syncs the client countdown clock with the server and auto-finalizes if expired.
 */
export async function syncAttemptClock(params: {
  attemptId: string;
  studentId: string;
}): Promise<
  ServiceResult<{
    status: "in_progress" | "submitted" | "auto_submitted" | "expired";
    serverNowIso: string;
    expiresAt: string;
    remainingMs: number;
  }>
> {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      message: "Server database credentials are not configured.",
    };
  }

  const { data: attempt, error } = await admin
    .from("attempts")
    .select("id, student_id, status, expires_at")
    .eq("id", params.attemptId)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to verify attempt clock.",
    };
  }

  if (!attempt) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Examination attempt not found.",
    };
  }

  if (attempt.student_id !== params.studentId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You do not own this examination attempt.",
    };
  }

  const nowMs = Date.now();
  if (attempt.status === "in_progress" && nowMs >= Date.parse(attempt.expires_at)) {
    await finalizeAndGradeAttempt({
      attemptId: attempt.id,
      studentId: params.studentId,
      reason: "auto_submitted",
    });
    return {
      ok: true,
      data: {
        status: "auto_submitted",
        serverNowIso: new Date(nowMs).toISOString(),
        expiresAt: attempt.expires_at,
        remainingMs: 0,
      },
    };
  }

  const remainingMs =
    attempt.status === "in_progress"
      ? Math.max(0, Date.parse(attempt.expires_at) - nowMs)
      : 0;

  return {
    ok: true,
    data: {
      status: attempt.status,
      serverNowIso: new Date(nowMs).toISOString(),
      expiresAt: attempt.expires_at,
      remainingMs,
    },
  };
}

/**
 * Sweeps expired in-progress attempts across all users (invoked by Vercel Cron).
 */
export async function sweepExpiredAttempts(): Promise<{
  checked: number;
  finalized: number;
}> {
  const admin = createAdminSupabaseClient();
  if (!admin) return { checked: 0, finalized: 0 };

  const nowIso = new Date().toISOString();
  const { data: expiredRows } = await admin
    .from("attempts")
    .select("id, student_id")
    .eq("status", "in_progress")
    .lte("expires_at", nowIso)
    .limit(50);

  let finalized = 0;
  for (const row of expiredRows ?? []) {
    const res = await finalizeAndGradeAttempt({
      attemptId: row.id,
      studentId: row.student_id,
      reason: "auto_submitted",
    });
    if (res.ok) finalized++;
  }

  return {
    checked: (expiredRows ?? []).length,
    finalized,
  };
}

/**
 * Atomically finalizes an attempt and computes server-side grades.
 * Duplicate concurrent submissions are prevented by conditional status update.
 */
export async function finalizeAndGradeAttempt(params: {
  attemptId: string;
  studentId: string;
  reason: "manual" | "auto_submitted";
}): Promise<ServiceResult<{ attemptId: string; alreadyFinalized: boolean }>> {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      message: "Server database credentials are not configured.",
    };
  }

  const { data: attempt, error: attemptError } = await admin
    .from("attempts")
    .select("id, exam_id, student_id, status, started_at, expires_at")
    .eq("id", params.attemptId)
    .maybeSingle();

  if (attemptError) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to verify examination attempt.",
    };
  }

  if (!attempt) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Examination attempt not found.",
    };
  }

  if (attempt.student_id !== params.studentId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You do not own this examination attempt.",
    };
  }

  if (attempt.status !== "in_progress") {
    return {
      ok: true,
      data: { attemptId: attempt.id, alreadyFinalized: true },
    };
  }

  const nowIso = new Date().toISOString();
  const isExpired = Date.now() >= Date.parse(attempt.expires_at);
  const nextStatus =
    isExpired || params.reason === "auto_submitted"
      ? "auto_submitted"
      : "submitted";

  // Atomic conditional claim: only one concurrent submission request can transition in_progress -> finalized
  const { data: claimed, error: claimError } = await admin
    .from("attempts")
    .update({
      status: nextStatus,
      submitted_at: nowIso,
    })
    .eq("id", attempt.id)
    .eq("student_id", params.studentId)
    .eq("status", "in_progress")
    .select("id")
    .maybeSingle();

  if (claimError) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to finalize attempt status.",
    };
  }

  if (!claimed) {
    return {
      ok: true,
      data: { attemptId: attempt.id, alreadyFinalized: true },
    };
  }

  const [examResult, examQuestionsResult, responsesResult] = await Promise.all([
    admin
      .from("exams")
      .select("positive_marks, negative_marks")
      .eq("id", attempt.exam_id)
      .single(),
    admin
      .from("exam_questions")
      .select(
        "question_id, question_order, section_label, positive_marks_override, negative_marks_override"
      )
      .eq("exam_id", attempt.exam_id)
      .order("question_order", { ascending: true }),
    admin
      .from("responses")
      .select("question_id, selected_option, time_spent_seconds")
      .eq("attempt_id", attempt.id),
  ]);

  if (examResult.error || !examResult.data || examQuestionsResult.error) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to load grading rules for this examination.",
    };
  }

  const questionIds = (examQuestionsResult.data ?? []).map((eq) => eq.question_id);
  const { data: answerKeyRows, error: keyError } =
    questionIds.length > 0
      ? await admin
          .from("questions")
          .select("id, subject_id, topic_id, question_text, correct_option")
          .in("id", questionIds)
      : { data: [], error: null };

  if (keyError) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to load server answer key for grading.",
    };
  }

  const topicIds = Array.from(
    new Set((answerKeyRows ?? []).map((q) => q.topic_id).filter((id): id is string => Boolean(id)))
  );
  const { data: topicRows } =
    topicIds.length > 0
      ? await admin.from("topics").select("id, name").in("id", topicIds)
      : { data: [] };

  const topicNameMap = new Map((topicRows ?? []).map((t) => [t.id, t.name]));
  const questionMetaMap = new Map((answerKeyRows ?? []).map((q) => [q.id, q]));
  const responseMetaMap = new Map(
    (responsesResult.data ?? []).map((r) => [r.question_id, r])
  );

  const gradableItems = (examQuestionsResult.data ?? []).flatMap((eq) => {
    const qMeta = questionMetaMap.get(eq.question_id);
    if (!qMeta) return [];
    const rMeta = responseMetaMap.get(eq.question_id);
    return [
      {
        questionId: eq.question_id,
        correctOption: qMeta.correct_option,
        selectedOption: rMeta?.selected_option ?? null,
        positiveMarks:
          eq.positive_marks_override !== null
            ? Number(eq.positive_marks_override)
            : Number(examResult.data.positive_marks),
        negativeMarks:
          eq.negative_marks_override !== null
            ? Number(eq.negative_marks_override)
            : Number(examResult.data.negative_marks),
      },
    ];
  });

  const summary = gradeExamResponses(gradableItems);
  const outcomeByQid = new Map(summary.outcomes.map((o) => [o.questionId, o]));

  await Promise.all(
    summary.outcomes.map((outcome) =>
      admin
        .from("responses")
        .update({
          is_correct: outcome.isCorrect,
          marks_awarded: outcome.marksAwarded,
        })
        .eq("attempt_id", attempt.id)
        .eq("question_id", outcome.questionId)
    )
  );

  const snapshot = buildResultSnapshot({
    startedAtIso: attempt.started_at,
    submittedAtIso: nowIso,
    items: (examQuestionsResult.data ?? []).flatMap((eq) => {
      const qMeta = questionMetaMap.get(eq.question_id);
      const outcome = outcomeByQid.get(eq.question_id);
      if (!qMeta || !outcome) return [];
      const rMeta = responseMetaMap.get(eq.question_id);
      return [
        {
          questionId: eq.question_id,
          order: eq.question_order,
          sectionLabel: eq.section_label,
          subjectId: qMeta.subject_id,
          topicId: qMeta.topic_id,
          topicName: qMeta.topic_id ? topicNameMap.get(qMeta.topic_id) ?? null : null,
          questionText: qMeta.question_text,
          isCorrect: outcome.isCorrect,
          marksAwarded: outcome.marksAwarded,
          positiveMarks:
            eq.positive_marks_override !== null
              ? Number(eq.positive_marks_override)
              : Number(examResult.data.positive_marks),
          timeSpentSeconds: rMeta?.time_spent_seconds ?? 0,
        },
      ];
    }),
  });

  const gradedAt = new Date().toISOString();
  const { error: gradeSaveError } = await admin
    .from("attempts")
    .update({
      score: summary.score,
      max_score: summary.maxScore,
      correct_count: summary.correctCount,
      incorrect_count: summary.incorrectCount,
      unanswered_count: summary.unansweredCount,
      total_questions: summary.totalQuestions,
      result_snapshot: snapshot as unknown as Json,
      graded_at: gradedAt,
    })
    .eq("id", attempt.id);

  if (gradeSaveError) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to save final graded score.",
    };
  }

  return {
    ok: true,
    data: { attemptId: attempt.id, alreadyFinalized: false },
  };
}

/**
 * Loads finalized examination results and detailed explanations for an attempt.
 * Refuses to reveal answers while an unexpired attempt is still in progress.
 */
export async function loadAttemptResults(params: {
  attemptId: string;
  viewerId: string;
  allowAdmin: boolean;
}): Promise<
  ServiceResult<
    | { state: "in_progress"; attemptId: string }
    | { state: "ready"; result: AttemptResultPayload }
  >
> {
  await io();
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      message: "Server database credentials are not configured.",
    };
  }

  const { data: attempt, error: attemptError } = await admin
    .from("attempts")
    .select("*")
    .eq("id", params.attemptId)
    .maybeSingle();

  if (attemptError) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to load attempt results.",
    };
  }

  if (!attempt) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Examination attempt not found.",
    };
  }

  if (attempt.student_id !== params.viewerId && !params.allowAdmin) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You do not have permission to view these results.",
    };
  }

  if (attempt.status === "in_progress") {
    if (Date.now() >= Date.parse(attempt.expires_at)) {
      await finalizeAndGradeAttempt({
        attemptId: attempt.id,
        studentId: attempt.student_id,
        reason: "auto_submitted",
      });
    } else {
      return {
        ok: true,
        data: { state: "in_progress", attemptId: attempt.id },
      };
    }
  }

  const { data: refreshedAttempt } = await admin
    .from("attempts")
    .select("*")
    .eq("id", attempt.id)
    .single();

  const finalAttempt = refreshedAttempt ?? attempt;
  if (finalAttempt.status === "in_progress") {
    return {
      ok: true,
      data: { state: "in_progress", attemptId: finalAttempt.id },
    };
  }

  const [examResult, examQuestionsResult, responsesResult] = await Promise.all([
    admin
      .from("exams")
      .select("id, title, program_id, positive_marks, negative_marks")
      .eq("id", finalAttempt.exam_id)
      .single(),
    admin
      .from("exam_questions")
      .select(
        "question_id, question_order, section_label, positive_marks_override, negative_marks_override"
      )
      .eq("exam_id", finalAttempt.exam_id)
      .order("question_order", { ascending: true }),
    admin
      .from("responses")
      .select(
        "question_id, selected_option, visit_status, is_marked_for_review, time_spent_seconds, is_correct, marks_awarded"
      )
      .eq("attempt_id", finalAttempt.id),
  ]);

  if (examResult.error || !examResult.data || examQuestionsResult.error) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to load examination breakdown.",
    };
  }

  const questionIds = (examQuestionsResult.data ?? []).map((eq) => eq.question_id);
  const [
    programResult,
    questionsResult,
    cohortResult,
    previousAttemptsResult,
    bookmarksResult,
  ] = await Promise.all([
    admin
      .from("exam_programs")
      .select("code")
      .eq("id", examResult.data.program_id)
      .maybeSingle(),
    questionIds.length > 0
      ? admin
          .from("questions")
          .select(
            "id, subject_id, topic_id, difficulty, question_text, question_text_hi, question_image_url, option_a, option_b, option_c, option_d, option_a_hi, option_b_hi, option_c_hi, option_d_hi, correct_option, explanation"
          )
          .in("id", questionIds)
      : Promise.resolve({ data: [], error: null }),
    admin
      .from("attempts")
      .select("score")
      .eq("exam_id", finalAttempt.exam_id)
      .in("status", ["submitted", "auto_submitted"])
      .not("score", "is", null),
    admin
      .from("attempts")
      .select(
        "id, score, max_score, correct_count, incorrect_count, started_at, submitted_at, result_snapshot"
      )
      .eq("exam_id", finalAttempt.exam_id)
      .eq("student_id", finalAttempt.student_id)
      .in("status", ["submitted", "auto_submitted"])
      .neq("id", finalAttempt.id)
      .lt("created_at", finalAttempt.created_at)
      .order("created_at", { ascending: false })
      .limit(1),
    questionIds.length > 0
      ? admin
          .from("question_bookmarks")
          .select("question_id, note")
          .eq("student_id", params.viewerId)
          .in("question_id", questionIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (questionsResult.error) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to load answer explanations.",
    };
  }

  const topicIds = Array.from(
    new Set(
      (questionsResult.data ?? [])
        .map((q) => q.topic_id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const { data: topicRows } =
    topicIds.length > 0
      ? await admin.from("topics").select("id, name").in("id", topicIds)
      : { data: [] };

  const topicNameMap = new Map((topicRows ?? []).map((t) => [t.id, t.name]));
  const questionMap = new Map((questionsResult.data ?? []).map((q) => [q.id, q]));
  const responseMap = new Map(
    (responsesResult.data ?? []).map((r) => [r.question_id, r])
  );

  const breakdown: ResultQuestionBreakdown[] = [];
  for (const eq of examQuestionsResult.data ?? []) {
    const q = questionMap.get(eq.question_id);
    if (!q) continue;

    const r = responseMap.get(eq.question_id);
    breakdown.push({
      questionId: q.id,
      order: eq.question_order,
      sectionLabel: eq.section_label,
      subjectId: q.subject_id,
      topicId: q.topic_id,
      topicName: q.topic_id ? topicNameMap.get(q.topic_id) ?? null : null,
      difficulty: q.difficulty,
      questionText: q.question_text,
      questionTextHi: q.question_text_hi ?? null,
      questionImageUrl: q.question_image_url,
      optionA: q.option_a,
      optionB: q.option_b,
      optionC: q.option_c,
      optionD: q.option_d,
      optionAHi: q.option_a_hi ?? null,
      optionBHi: q.option_b_hi ?? null,
      optionCHi: q.option_c_hi ?? null,
      optionDHi: q.option_d_hi ?? null,
      selectedOption: r?.selected_option ?? null,
      correctOption: q.correct_option,
      explanation: q.explanation,
      isCorrect: r?.is_correct ?? null,
      isMarkedForReview: r?.is_marked_for_review ?? false,
      visitStatus: r?.visit_status ?? "not_visited",
      timeSpentSeconds: r?.time_spent_seconds ?? 0,
      marksAwarded: Number(r?.marks_awarded ?? 0),
      positiveMarks:
        eq.positive_marks_override !== null
          ? Number(eq.positive_marks_override)
          : Number(examResult.data.positive_marks),
      negativeMarks:
        eq.negative_marks_override !== null
          ? Number(eq.negative_marks_override)
          : Number(examResult.data.negative_marks),
    });
  }

  const storedSnapshot = finalAttempt.result_snapshot as ResultSnapshot | null;
  const snapshot: ResultSnapshot =
    storedSnapshot && storedSnapshot.version === 1
      ? storedSnapshot
      : buildResultSnapshot({
          startedAtIso: finalAttempt.started_at,
          submittedAtIso: finalAttempt.submitted_at ?? finalAttempt.updated_at,
          items: breakdown.map((b) => ({
            questionId: b.questionId,
            order: b.order,
            sectionLabel: b.sectionLabel,
            subjectId: b.subjectId,
            topicId: b.topicId,
            topicName: b.topicName,
            questionText: b.questionText,
            isCorrect: b.isCorrect,
            marksAwarded: b.marksAwarded,
            positiveMarks: b.positiveMarks,
            timeSpentSeconds: b.timeSpentSeconds,
          })),
        });

  const cohortScores = (cohortResult.data ?? [])
    .map((r) => (r.score !== null ? Number(r.score) : null))
    .filter((n): n is number => n !== null);
  const cohort = computePercentileRank(snapshot.overall.score, cohortScores);

  const prevRow = (previousAttemptsResult.data ?? [])[0];
  let previousComparison: PreviousAttemptComparison | null = null;
  if (prevRow && prevRow.score !== null) {
    const prevSnap = prevRow.result_snapshot as ResultSnapshot | null;
    const prevScore = Number(prevRow.score);
    const prevMax = Number(prevRow.max_score ?? 0);
    const prevAttempted = prevRow.correct_count + prevRow.incorrect_count;
    const prevPct =
      prevSnap?.overall.percentage ??
      (prevMax > 0 ? Math.round((prevScore / prevMax) * 1000) / 10 : 0);
    const prevAcc =
      prevSnap?.overall.accuracyPercent ??
      (prevAttempted > 0
        ? Math.round((prevRow.correct_count / prevAttempted) * 1000) / 10
        : null);
    const prevTime =
      prevSnap?.overall.totalTimeSeconds ??
      (prevRow.submitted_at
        ? Math.max(
            0,
            Math.round(
              (Date.parse(prevRow.submitted_at) -
                Date.parse(prevRow.started_at)) /
                1000
            )
          )
        : 0);

    previousComparison = computeAttemptComparison({
      current: {
        score: snapshot.overall.score,
        percentage: snapshot.overall.percentage,
        accuracyPercent: snapshot.overall.accuracyPercent,
        totalTimeSeconds: snapshot.overall.totalTimeSeconds,
      },
      previous: {
        attemptId: prevRow.id,
        submittedAt: prevRow.submitted_at,
        score: prevScore,
        percentage: prevPct,
        accuracyPercent: prevAcc,
        totalTimeSeconds: prevTime,
      },
    });
  }

  const bookmarks: Record<string, string> = {};
  for (const b of bookmarksResult.data ?? []) {
    bookmarks[b.question_id] = b.note ?? "";
  }

  return {
    ok: true,
    data: {
      state: "ready",
      result: {
        attemptId: finalAttempt.id,
        examId: examResult.data.id,
        examTitle: examResult.data.title,
        programCode: programResult.data?.code ?? "NCET",
        status: finalAttempt.status,
        startedAt: finalAttempt.started_at,
        submittedAt: finalAttempt.submitted_at,
        score: Number(finalAttempt.score ?? 0),
        maxScore: Number(finalAttempt.max_score ?? 0),
        correctCount: finalAttempt.correct_count,
        incorrectCount: finalAttempt.incorrect_count,
        unansweredCount: finalAttempt.unanswered_count,
        totalQuestions: finalAttempt.total_questions,
        snapshot,
        cohort,
        previousComparison,
        bookmarks,
        questions: breakdown,
      },
    },
  };
}

/**
 * Creates a private custom practice exam & active attempt containing only
 * the questions answered incorrectly in a finalized parent attempt.
 */
export async function createRetryIncorrectAttempt(params: {
  attemptId: string;
  studentId: string;
}): Promise<ServiceResult<{ attemptId: string }>> {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      message: "Server database credentials are not configured.",
    };
  }

  const { data: attempt, error: attemptError } = await admin
    .from("attempts")
    .select("id, exam_id, student_id, status")
    .eq("id", params.attemptId)
    .maybeSingle();

  if (attemptError) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to verify parent attempt.",
    };
  }

  if (!attempt) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Examination attempt not found.",
    };
  }

  if (attempt.student_id !== params.studentId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "You can only create retry sets from your own attempts.",
    };
  }

  if (attempt.status === "in_progress") {
    return {
      ok: false,
      code: "EXAM_UNAVAILABLE",
      message: "Submit this examination before retrying incorrect questions.",
    };
  }

  const [examResult, examQuestionsResult, incorrectResponsesResult] =
    await Promise.all([
      admin
        .from("exams")
        .select(
          "id, program_id, title, positive_marks, negative_marks, instructions"
        )
        .eq("id", attempt.exam_id)
        .single(),
      admin
        .from("exam_questions")
        .select(
          "question_id, question_order, section_label, positive_marks_override, negative_marks_override"
        )
        .eq("exam_id", attempt.exam_id)
        .order("question_order", { ascending: true }),
      admin
        .from("responses")
        .select("question_id")
        .eq("attempt_id", attempt.id)
        .eq("is_correct", false),
    ]);

  if (
    examResult.error ||
    !examResult.data ||
    examQuestionsResult.error ||
    incorrectResponsesResult.error
  ) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to load incorrect questions for retry.",
    };
  }

  const incorrectIds = new Set(
    (incorrectResponsesResult.data ?? []).map((r) => r.question_id)
  );
  const selectedQuestions = (examQuestionsResult.data ?? []).filter((eq) =>
    incorrectIds.has(eq.question_id)
  );

  if (selectedQuestions.length === 0) {
    return {
      ok: false,
      code: "NO_QUESTIONS",
      message: "You have no incorrect questions in this attempt to retry.",
    };
  }

  const durationMinutes = Math.max(5, selectedQuestions.length);
  const retrySlug = `retry-${attempt.id.slice(0, 8)}-${Date.now().toString(36)}`;
  const cleanTitle = examResult.data.title.startsWith("Retry Incorrect:")
    ? examResult.data.title
    : `Retry Incorrect: ${examResult.data.title}`;

  const { data: retryExam, error: examInsertError } = await admin
    .from("exams")
    .insert({
      program_id: examResult.data.program_id,
      slug: retrySlug,
      title: cleanTitle,
      description: `Targeted practice set from incorrect answers in ${examResult.data.title}.`,
      mode: "chapter_wise",
      duration_minutes: durationMinutes,
      total_questions: selectedQuestions.length,
      positive_marks: examResult.data.positive_marks,
      negative_marks: examResult.data.negative_marks,
      publication_status: "published",
      instructions:
        examResult.data.instructions ??
        "Focused retry of questions answered incorrectly in your previous attempt.",
      is_custom_retry: true,
      owner_student_id: params.studentId,
      created_by: params.studentId,
    })
    .select("id")
    .single();

  if (examInsertError || !retryExam) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to create retry examination set.",
    };
  }

  const { error: eqInsertError } = await admin.from("exam_questions").insert(
    selectedQuestions.map((eq, index) => ({
      exam_id: retryExam.id,
      question_id: eq.question_id,
      question_order: index + 1,
      section_label: eq.section_label,
      positive_marks_override: eq.positive_marks_override,
      negative_marks_override: eq.negative_marks_override,
    }))
  );

  if (eqInsertError) {
    await admin.from("exams").delete().eq("id", retryExam.id);
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to link questions to retry examination.",
    };
  }

  const nowMs = Date.now();
  const startedAtIso = new Date(nowMs).toISOString();
  const expiresAtIso = new Date(
    nowMs + durationMinutes * 60 * 1000
  ).toISOString();

  const { data: newAttempt, error: attemptInsertError } = await admin
    .from("attempts")
    .insert({
      exam_id: retryExam.id,
      student_id: params.studentId,
      status: "in_progress",
      started_at: startedAtIso,
      expires_at: expiresAtIso,
      total_questions: selectedQuestions.length,
      last_question_index: 0,
      parent_attempt_id: attempt.id,
    })
    .select("id")
    .single();

  if (attemptInsertError || !newAttempt) {
    await admin.from("exams").delete().eq("id", retryExam.id);
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to start retry examination attempt.",
    };
  }

  await admin.from("responses").insert(
    selectedQuestions.map((eq, idx) => ({
      attempt_id: newAttempt.id,
      question_id: eq.question_id,
      visit_status: idx === 0 ? ("not_answered" as const) : ("not_visited" as const),
      is_marked_for_review: false,
    }))
  );

  return {
    ok: true,
    data: { attemptId: newAttempt.id },
  };
}

