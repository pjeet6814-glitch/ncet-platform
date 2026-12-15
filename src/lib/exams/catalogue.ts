import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ExamRow } from "@/types/database";

const uuidSchema = z.string().uuid();

export interface PublicExamSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  mode: ExamRow["mode"];
  durationMinutes: number;
  totalQuestions: number;
  positiveMarks: number;
  negativeMarks: number;
  programCode: string;
  programName: string;
  subjectName: string | null;
  startsAt: string | null;
  endsAt: string | null;
  activeAttemptId?: string | null;
}

export interface PublicExamDetail extends PublicExamSummary {
  instructions: string[];
  assignedQuestionCount: number;
  activeAttemptId: string | null;
}

function parseInstructions(raw: ExamRow["instructions"]): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

/**
 * Fetches published examinations from Supabase PostgreSQL for the public catalogue.
 */
export async function getPublishedExams(filters?: {
  mode?: string;
  programCode?: string;
  userId?: string | null;
}): Promise<{
  configured: boolean;
  exams: PublicExamSummary[];
  error: string | null;
}> {
  await io();
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { configured: false, exams: [], error: null };
  }

  let query = supabase
    .from("exams")
    .select(
      "id, slug, title, description, mode, duration_minutes, total_questions, positive_marks, negative_marks, program_id, subject_id, starts_at, ends_at, created_at"
    )
    .eq("publication_status", "published")
    .order("created_at", { ascending: false });

  if (
    filters?.mode === "full_length" ||
    filters?.mode === "subject_wise" ||
    filters?.mode === "chapter_wise"
  ) {
    query = query.eq("mode", filters.mode);
  }

  const [examsResult, programsResult, subjectsResult, activeAttemptsResult] =
    await Promise.all([
      query,
      supabase.from("exam_programs").select("id, code, name"),
      supabase.from("subjects").select("id, name"),
      filters?.userId
        ? supabase
            .from("attempts")
            .select("id, exam_id, expires_at")
            .eq("student_id", filters.userId)
            .eq("status", "in_progress")
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
    ]);

  if (examsResult.error) {
    return {
      configured: true,
      exams: [],
      error: "Unable to load examinations from the database right now.",
    };
  }

  const programMap = new Map(
    (programsResult.data ?? []).map((program) => [program.id, program])
  );
  const subjectMap = new Map(
    (subjectsResult.data ?? []).map((subject) => [subject.id, subject.name])
  );
  const nowMs = Date.now();
  const activeAttemptByExamId = new Map<string, string>();
  for (const a of activeAttemptsResult.data ?? []) {
    if (!activeAttemptByExamId.has(a.exam_id) && Date.parse(a.expires_at) > nowMs) {
      activeAttemptByExamId.set(a.exam_id, a.id);
    }
  }

  const exams: PublicExamSummary[] = (examsResult.data ?? [])
    .map((row) => {
      const program = programMap.get(row.program_id);
      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        description: row.description,
        mode: row.mode,
        durationMinutes: row.duration_minutes,
        totalQuestions: row.total_questions,
        positiveMarks: Number(row.positive_marks),
        negativeMarks: Number(row.negative_marks),
        programCode: program?.code ?? "NCET",
        programName: program?.name ?? "NCET",
        subjectName: row.subject_id ? subjectMap.get(row.subject_id) ?? null : null,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
        activeAttemptId: activeAttemptByExamId.get(row.id) ?? null,
      };
    })
    .filter((exam) =>
      filters?.programCode
        ? exam.programCode.toUpperCase() === filters.programCode.toUpperCase()
        : true
    );

  return {
    configured: true,
    exams,
    error: null,
  };
}

/**
 * Fetches a single published examination by UUID or slug along with active user attempt info.
 */
export async function getPublishedExamByIdentifier(
  identifier: string,
  userId?: string | null
): Promise<{
  configured: boolean;
  exam: PublicExamDetail | null;
  error: string | null;
}> {
  await io();
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { configured: false, exam: null, error: null };
  }

  const isUuid = uuidSchema.safeParse(identifier).success;

  const examQuery = supabase
    .from("exams")
    .select("*")
    .eq("publication_status", "published")
    .eq(isUuid ? "id" : "slug", identifier)
    .maybeSingle();

  const { data: row, error } = await examQuery;

  if (error) {
    return {
      configured: true,
      exam: null,
      error: "Unable to load examination details from the database.",
    };
  }

  if (!row) {
    return { configured: true, exam: null, error: null };
  }

  const [programResult, subjectResult, questionCountResult, activeAttemptResult] =
    await Promise.all([
      supabase
        .from("exam_programs")
        .select("code, name")
        .eq("id", row.program_id)
        .maybeSingle(),
      row.subject_id
        ? supabase
            .from("subjects")
            .select("name")
            .eq("id", row.subject_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("exam_questions")
        .select("id", { count: "exact", head: true })
        .eq("exam_id", row.id),
      userId
        ? supabase
            .from("attempts")
            .select("id, expires_at")
            .eq("exam_id", row.id)
            .eq("student_id", userId)
            .eq("status", "in_progress")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  const activeAttempt =
    activeAttemptResult.data &&
    Date.parse(activeAttemptResult.data.expires_at) > Date.now()
      ? activeAttemptResult.data.id
      : null;

  return {
    configured: true,
    exam: {
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      mode: row.mode,
      durationMinutes: row.duration_minutes,
      totalQuestions: row.total_questions,
      positiveMarks: Number(row.positive_marks),
      negativeMarks: Number(row.negative_marks),
      programCode: programResult.data?.code ?? "NCET",
      programName: programResult.data?.name ?? "NCET",
      subjectName: subjectResult.data?.name ?? null,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      instructions: parseInstructions(row.instructions),
      assignedQuestionCount: questionCountResult.count ?? 0,
      activeAttemptId: activeAttempt,
    },
    error: null,
  };
}

