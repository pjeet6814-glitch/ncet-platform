import "server-only";
import { io } from "next/cache";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Verifies an active administrator session for Server Actions without redirecting.
 */
export async function verifyAdminActor(): Promise<
  | { ok: true; adminId: string }
  | { ok: false; message: string }
> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, message: "Authentication required." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.role !== "admin" ||
    !profile.is_active
  ) {
    return { ok: false, message: "Administrator permissions required." };
  }

  return { ok: true, adminId: user.id };
}

export async function loadAdminOverviewData() {
  await io();
  const admin = createAdminSupabaseClient();
  if (!admin) return null;

  const [
    programsRes,
    subjectsRes,
    topicsRes,
    questionsRes,
    examsRes,
    studentsRes,
    attemptsRes,
  ] = await Promise.all([
    admin.from("exam_programs").select("id", { count: "exact", head: true }),
    admin.from("subjects").select("id", { count: "exact", head: true }),
    admin.from("topics").select("id", { count: "exact", head: true }),
    admin
      .from("questions")
      .select("verification_status, publication_status"),
    admin.from("exams").select("publication_status"),
    admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "student"),
    admin.from("attempts").select("id", { count: "exact", head: true }),
  ]);

  const questions = questionsRes.data ?? [];
  const exams = examsRes.data ?? [];

  return {
    programsCount: programsRes.count ?? 0,
    subjectsCount: subjectsRes.count ?? 0,
    topicsCount: topicsRes.count ?? 0,
    questionsTotal: questions.length,
    questionsDraft: questions.filter((q) => q.verification_status === "draft")
      .length,
    questionsVerified: questions.filter(
      (q) => q.verification_status === "verified"
    ).length,
    questionsApproved: questions.filter(
      (q) => q.verification_status === "approved"
    ).length,
    questionsPublished: questions.filter(
      (q) => q.publication_status === "published"
    ).length,
    examsTotal: exams.length,
    examsPublished: exams.filter((e) => e.publication_status === "published")
      .length,
    studentsCount: studentsRes.count ?? 0,
    attemptsCount: attemptsRes.count ?? 0,
  };
}

export async function loadAdminTaxonomyData() {
  await io();
  const admin = createAdminSupabaseClient();
  if (!admin) return null;

  const [programsRes, subjectsRes, topicsRes] = await Promise.all([
    admin
      .from("exam_programs")
      .select("id, code, name, description, is_active")
      .order("code", { ascending: true }),
    admin
      .from("subjects")
      .select("id, program_id, name, slug, section_category, display_order, is_active")
      .order("display_order", { ascending: true })
      .order("name", { ascending: true }),
    admin
      .from("topics")
      .select("id, subject_id, name, slug, display_order, is_active")
      .order("display_order", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  return {
    programs: programsRes.data ?? [],
    subjects: subjectsRes.data ?? [],
    topics: topicsRes.data ?? [],
    error:
      programsRes.error?.message ??
      subjectsRes.error?.message ??
      topicsRes.error?.message ??
      null,
  };
}

export async function loadAdminQuestionsData(filters?: {
  subjectId?: string;
  verificationStatus?: string;
  publicationStatus?: string;
}) {
  await io();
  const admin = createAdminSupabaseClient();
  if (!admin) return null;

  let query = admin
    .from("questions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (filters?.subjectId) {
    query = query.eq("subject_id", filters.subjectId);
  }
  if (
    filters?.verificationStatus === "draft" ||
    filters?.verificationStatus === "verified" ||
    filters?.verificationStatus === "approved"
  ) {
    query = query.eq("verification_status", filters.verificationStatus);
  }
  if (
    filters?.publicationStatus === "unpublished" ||
    filters?.publicationStatus === "published" ||
    filters?.publicationStatus === "archived"
  ) {
    query = query.eq("publication_status", filters.publicationStatus);
  }

  const [questionsRes, subjectsRes, topicsRes] = await Promise.all([
    query,
    admin
      .from("subjects")
      .select("id, program_id, name, slug, section_category")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    admin
      .from("topics")
      .select("id, subject_id, name, slug")
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  return {
    questions: questionsRes.data ?? [],
    subjects: subjectsRes.data ?? [],
    topics: topicsRes.data ?? [],
    error:
      questionsRes.error?.message ??
      subjectsRes.error?.message ??
      topicsRes.error?.message ??
      null,
  };
}

export async function loadAdminExamsData() {
  await io();
  const admin = createAdminSupabaseClient();
  if (!admin) return null;

  const [examsRes, programsRes, subjectsRes, topicsRes, examQuestionsRes, approvedQuestionsRes] =
    await Promise.all([
      admin
        .from("exams")
        .select("*")
        .order("created_at", { ascending: false }),
      admin
        .from("exam_programs")
        .select("id, code, name")
        .eq("is_active", true)
        .order("code", { ascending: true }),
      admin
        .from("subjects")
        .select("id, program_id, name")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      admin
        .from("topics")
        .select("id, subject_id, name")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      admin
        .from("exam_questions")
        .select("id, exam_id, question_id, question_order, section_label")
        .order("question_order", { ascending: true }),
      admin
        .from("questions")
        .select("id, subject_id, question_text, difficulty, verification_status, publication_status")
        .eq("verification_status", "approved")
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

  return {
    exams: examsRes.data ?? [],
    programs: programsRes.data ?? [],
    subjects: subjectsRes.data ?? [],
    topics: topicsRes.data ?? [],
    examQuestions: examQuestionsRes.data ?? [],
    approvedQuestions: approvedQuestionsRes.data ?? [],
    error:
      examsRes.error?.message ??
      programsRes.error?.message ??
      examQuestionsRes.error?.message ??
      null,
  };
}

