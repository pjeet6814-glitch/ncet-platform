import "server-only";
import { io } from "next/cache";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  PRACTICE_CATEGORIES,
  filterPracticeQuestions,
  type PracticeFilterInput,
  type PracticeQuestionItem,
} from "@/lib/practice/filter";

export interface PracticeCategoryStat {
  value: string;
  label: string;
  questionCount: number;
}

export interface PracticeSubjectStat {
  id: string;
  name: string;
  slug: string;
  sectionCategory: string;
  questionCount: number;
  topicCount: number;
}

export interface PracticeTopicStat {
  id: string;
  subjectId: string;
  name: string;
  slug: string;
  questionCount: number;
}

export interface PracticePageData {
  configured: boolean;
  totalPublishedCount: number;
  categories: PracticeCategoryStat[];
  subjects: PracticeSubjectStat[];
  topics: PracticeTopicStat[];
  questions: PracticeQuestionItem[];
  error: string | null;
}

const QUESTION_BATCH_SIZE = 1000;

/**
 * Fetches stripped, published questions for a chosen subject and topic (or "all").
 * Never selects correct_option or explanation.
 */
export async function loadPracticeQuestionsForSelection(selection: {
  subjectId: string;
  topicId: string;
  difficulty?: string;
}): Promise<{ questions: PracticeQuestionItem[]; error: string | null }> {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return { questions: [], error: "Supabase service client is not configured." };
  }

  const [{ data: subject, error: subjErr }, { data: topicRows, error: topErr }] =
    await Promise.all([
      admin
        .from("subjects")
        .select("id, name, section_category")
        .eq("id", selection.subjectId)
        .eq("is_active", true)
        .maybeSingle(),
      admin
        .from("topics")
        .select("id, name")
        .eq("subject_id", selection.subjectId)
        .eq("is_active", true),
    ]);

  if (subjErr || topErr) {
    return {
      questions: [],
      error: subjErr?.message ?? topErr?.message ?? "Unable to load subject.",
    };
  }

  if (!subject) {
    return { questions: [], error: "Subject not found or inactive." };
  }

  let qQuery = admin
    .from("questions")
    .select(
      "id, subject_id, topic_id, question_text, question_image_url, option_a, option_b, option_c, option_d, difficulty, source_reference"
    )
    .eq("verification_status", "approved")
    .eq("publication_status", "published")
    .eq("subject_id", selection.subjectId)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });

  if (selection.topicId !== "all") {
    qQuery = qQuery.eq("topic_id", selection.topicId);
  }

  const { data: qRows, error: qError } = await qQuery;
  if (qError) {
    return {
      questions: [],
      error: "Unable to load practice questions for this selection.",
    };
  }

  const topicMap = new Map((topicRows ?? []).map((t) => [t.id, t.name]));

  const normalized: PracticeQuestionItem[] = (qRows ?? []).map((row) => ({
    id: row.id,
    subjectId: subject.id,
    subjectName: subject.name,
    sectionCategory: subject.section_category,
    topicId: row.topic_id,
    topicName: row.topic_id ? topicMap.get(row.topic_id) ?? null : null,
    questionText: row.question_text,
    questionImageUrl: row.question_image_url,
    optionA: row.option_a,
    optionB: row.option_b,
    optionC: row.option_c,
    optionD: row.option_d,
    difficulty: row.difficulty,
    sourceReference: row.source_reference,
  }));

  return {
    questions: filterPracticeQuestions(normalized, {
      difficulty: selection.difficulty,
    }),
    error: null,
  };
}

/**
 * Loads live published counts across categories, subjects, and topics,
 * and loads stripped question items when a subject and topic (or "all") are
 * pre-selected in URL search parameters.
 */
export async function loadPracticeBankData(
  filters: PracticeFilterInput
): Promise<PracticePageData> {
  await io();
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      configured: false,
      totalPublishedCount: 0,
      categories: [],
      subjects: [],
      topics: [],
      questions: [],
      error: "Supabase service client is not configured.",
    };
  }

  const [subjectsRes, topicsRes] = await Promise.all([
    admin
      .from("subjects")
      .select("id, name, slug, section_category, display_order")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .order("name", { ascending: true }),
    admin
      .from("topics")
      .select("id, subject_id, name, slug, display_order")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  if (subjectsRes.error || topicsRes.error) {
    return {
      configured: true,
      totalPublishedCount: 0,
      categories: [],
      subjects: [],
      topics: [],
      questions: [],
      error:
        subjectsRes.error?.message ??
        topicsRes.error?.message ??
        "Unable to load subjects and topics.",
    };
  }

  const countRows: Array<{ subject_id: string; topic_id: string | null }> = [];
  let offset = 0;
  while (true) {
    const { data, error } = await admin
      .from("questions")
      .select("subject_id, topic_id")
      .eq("verification_status", "approved")
      .eq("publication_status", "published")
      .range(offset, offset + QUESTION_BATCH_SIZE - 1);

    if (error) {
      return {
        configured: true,
        totalPublishedCount: 0,
        categories: [],
        subjects: [],
        topics: [],
        questions: [],
        error: "Unable to load published practice counts right now.",
      };
    }

    if (!data || data.length === 0) break;
    countRows.push(...data);
    if (data.length < QUESTION_BATCH_SIZE) break;
    offset += QUESTION_BATCH_SIZE;
  }

  const subjectMap = new Map((subjectsRes.data ?? []).map((s) => [s.id, s]));
  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t]));

  const categoryCounts = new Map<string, number>();
  const subjectCounts = new Map<string, number>();
  const topicCounts = new Map<string, number>();
  const topicCountPerSubject = new Map<string, number>();

  for (const t of topicsRes.data ?? []) {
    topicCountPerSubject.set(
      t.subject_id,
      (topicCountPerSubject.get(t.subject_id) ?? 0) + 1
    );
  }

  let totalPublishedCount = 0;
  for (const row of countRows) {
    const subject = subjectMap.get(row.subject_id);
    if (!subject) continue;
    totalPublishedCount++;
    categoryCounts.set(
      subject.section_category,
      (categoryCounts.get(subject.section_category) ?? 0) + 1
    );
    subjectCounts.set(subject.id, (subjectCounts.get(subject.id) ?? 0) + 1);
    if (row.topic_id && topicMap.has(row.topic_id)) {
      topicCounts.set(row.topic_id, (topicCounts.get(row.topic_id) ?? 0) + 1);
    }
  }

  const categories: PracticeCategoryStat[] = PRACTICE_CATEGORIES.map((cat) => ({
    value: cat.value,
    label: cat.label,
    questionCount: categoryCounts.get(cat.value) ?? 0,
  }));

  const subjects: PracticeSubjectStat[] = (subjectsRes.data ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    slug: s.slug,
    sectionCategory: s.section_category,
    questionCount: subjectCounts.get(s.id) ?? 0,
    topicCount: topicCountPerSubject.get(s.id) ?? 0,
  }));

  const topics: PracticeTopicStat[] = (topicsRes.data ?? []).map((t) => ({
    id: t.id,
    subjectId: t.subject_id,
    name: t.name,
    slug: t.slug,
    questionCount: topicCounts.get(t.id) ?? 0,
  }));

  const selectedSubjectId = filters.subjectId?.trim() || "";
  const selectedTopicId = filters.topicId?.trim() || "";

  if (!selectedSubjectId || !selectedTopicId || !subjectMap.has(selectedSubjectId)) {
    return {
      configured: true,
      totalPublishedCount,
      categories,
      subjects,
      topics,
      questions: [],
      error: null,
    };
  }

  const { questions, error: qError } = await loadPracticeQuestionsForSelection({
    subjectId: selectedSubjectId,
    topicId: selectedTopicId,
    difficulty: filters.difficulty,
  });

  return {
    configured: true,
    totalPublishedCount,
    categories,
    subjects,
    topics,
    questions,
    error: qError,
  };
}
