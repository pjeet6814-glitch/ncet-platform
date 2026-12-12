import "server-only";
import { io } from "next/cache";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { gradeExamResponses } from "@/lib/exams/grading";
import {
  deriveQuestionVisitStatus,
  type AnswerOption,
} from "@/lib/exams/palette";
import type { SaveResponsePayload } from "@/lib/exams/schemas";
import type { QuestionVisitStatus } from "@/types/exam";

export interface ClientExamQuestion {
  questionId: string;
  order: number;
  sectionLabel: string;
  questionText: string;
  questionImageUrl: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  positiveMarks: number;
  negativeMarks: number;
  selectedOption: AnswerOption | null;
  isMarkedForReview: boolean;
  visitStatus: QuestionVisitStatus;
}

export interface AttemptWorkspacePayload {
  attemptId: string;
  examId: string;
  examTitle: string;
  programCode: string;
  durationMinutes: number;
  startedAt: string;
  expiresAt: string;
  serverNowIso: string;
  questions: ClientExamQuestion[];
}

export interface ResultQuestionBreakdown {
  questionId: string;
  order: number;
  sectionLabel: string;
  questionText: string;
  questionImageUrl: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  selectedOption: AnswerOption | null;
  correctOption: AnswerOption;
  explanation: string;
  isCorrect: boolean | null;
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
    .select("id, exam_id, student_id, status, started_at, expires_at")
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

  const [examResult, examQuestionsResult, responsesResult] = await Promise.all([
    admin
      .from("exams")
      .select("id, title, program_id, duration_minutes, positive_marks, negative_marks")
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
      .select("question_id, selected_option, visit_status, is_marked_for_review")
      .eq("attempt_id", attempt.id),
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
            "id, question_text, question_image_url, option_a, option_b, option_c, option_d"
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
      questionImageUrl: q.question_image_url,
      optionA: q.option_a,
      optionB: q.option_b,
      optionC: q.option_c,
      optionD: q.option_d,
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
    });
  }

  return {
    ok: true,
    data: {
      state: "active",
      workspace: {
        attemptId: attempt.id,
        examId: exam.id,
        examTitle: exam.title,
        programCode: programResult.data?.code ?? "NCET",
        durationMinutes: exam.duration_minutes,
        startedAt: attempt.started_at,
        expiresAt: attempt.expires_at,
        serverNowIso: new Date().toISOString(),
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
    .select("id, exam_id, student_id, status, expires_at")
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

  return {
    ok: true,
    data: { visitStatus, savedAt },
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
    .select("id, exam_id, student_id, status, expires_at")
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
        "question_id, positive_marks_override, negative_marks_override"
      )
      .eq("exam_id", attempt.exam_id)
      .order("question_order", { ascending: true }),
    admin
      .from("responses")
      .select("question_id, selected_option")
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
          .select("id, correct_option")
          .in("id", questionIds)
      : { data: [], error: null };

  if (keyError) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to load server answer key for grading.",
    };
  }

  const correctOptionMap = new Map(
    (answerKeyRows ?? []).map((q) => [q.id, q.correct_option])
  );
  const selectedOptionMap = new Map(
    (responsesResult.data ?? []).map((r) => [r.question_id, r.selected_option])
  );

  const gradableItems = (examQuestionsResult.data ?? []).flatMap((eq) => {
    const correctOption = correctOptionMap.get(eq.question_id);
    if (!correctOption) return [];
    return [
      {
        questionId: eq.question_id,
        correctOption,
        selectedOption: selectedOptionMap.get(eq.question_id) ?? null,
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
      .select("question_id, selected_option, is_correct, marks_awarded")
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
  const [programResult, questionsResult] = await Promise.all([
    admin
      .from("exam_programs")
      .select("code")
      .eq("id", examResult.data.program_id)
      .maybeSingle(),
    questionIds.length > 0
      ? admin
          .from("questions")
          .select(
            "id, question_text, question_image_url, option_a, option_b, option_c, option_d, correct_option, explanation"
          )
          .in("id", questionIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (questionsResult.error) {
    return {
      ok: false,
      code: "DATABASE_ERROR",
      message: "Unable to load answer explanations.",
    };
  }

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
      questionText: q.question_text,
      questionImageUrl: q.question_image_url,
      optionA: q.option_a,
      optionB: q.option_b,
      optionC: q.option_c,
      optionD: q.option_d,
      selectedOption: r?.selected_option ?? null,
      correctOption: q.correct_option,
      explanation: q.explanation,
      isCorrect: r?.is_correct ?? null,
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
        questions: breakdown,
      },
    },
  };
}

