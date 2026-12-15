import "server-only";
import { io } from "next/cache";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  PRACTICE_CATEGORIES,
  filterPracticeQuestions,
  paginatePracticeItems,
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
  pagination: {
    page: number;
    totalPages: number;
    totalItems: number;
    pageSize: number;
  };
  error: string | null;
}

const QUESTION_BATCH_SIZE = 1000;

/**
 * Loads published NCET practice questions (without exposing answer keys or explanations)
 * grouped with live category, subject, and topic counts.
 */
export async function loadPracticeBankData(
  filters: PracticeFilterInput & { page?: number; pageSize?: number }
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
      pagination: { page: 1, totalPages: 1, totalItems: 0, pageSize: 20 },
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
      pagination: { page: 1, totalPages: 1, totalItems: 0, pageSize: 20 },
      error:
        subjectsRes.error?.message ??
        topicsRes.error?.message ??
        "Unable to load subjects and topics.",
    };
  }

  // Paginate published questions cleanly in 1,000-row batches (PostgREST cap)
  const rawQuestions: Array<{
    id: string;
    subject_id: string;
    topic_id: string | null;
    question_text: string;
    question_image_url: string | null;
    option_a: string;
    option_b: string;
    option_c: string;
    option_d: string;
    difficulty: "easy" | "medium" | "hard";
    source_reference: string;
  }> = [];

  let offset = 0;
  while (true) {
    const { data, error } = await admin
      .from("questions")
      .select(
        "id, subject_id, topic_id, question_text, question_image_url, option_a, option_b, option_c, option_d, difficulty, source_reference"
      )
      .eq("verification_status", "approved")
      .eq("publication_status", "published")
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + QUESTION_BATCH_SIZE - 1);

    if (error) {
      return {
        configured: true,
        totalPublishedCount: 0,
        categories: [],
        subjects: [],
        topics: [],
        questions: [],
        pagination: { page: 1, totalPages: 1, totalItems: 0, pageSize: 20 },
        error: "Unable to load published practice questions right now.",
      };
    }

    if (!data || data.length === 0) break;
    rawQuestions.push(...data);
    if (data.length < QUESTION_BATCH_SIZE) break;
    offset += QUESTION_BATCH_SIZE;
  }

  const subjectMap = new Map((subjectsRes.data ?? []).map((s) => [s.id, s]));
  const topicMap = new Map((topicsRes.data ?? []).map((t) => [t.id, t]));

  const categoryCounts = new Map<string, number>();
  const subjectCounts = new Map<string, number>();
  const topicCounts = new Map<string, number>();

  const normalizedQuestions: PracticeQuestionItem[] = [];

  for (const row of rawQuestions) {
    const subject = subjectMap.get(row.subject_id);
    if (!subject) continue;

    const topic = row.topic_id ? topicMap.get(row.topic_id) ?? null : null;

    categoryCounts.set(
      subject.section_category,
      (categoryCounts.get(subject.section_category) ?? 0) + 1
    );
    subjectCounts.set(subject.id, (subjectCounts.get(subject.id) ?? 0) + 1);
    if (topic) {
      topicCounts.set(topic.id, (topicCounts.get(topic.id) ?? 0) + 1);
    }

    normalizedQuestions.push({
      id: row.id,
      subjectId: subject.id,
      subjectName: subject.name,
      sectionCategory: subject.section_category,
      topicId: topic?.id ?? null,
      topicName: topic?.name ?? null,
      questionText: row.question_text,
      questionImageUrl: row.question_image_url,
      optionA: row.option_a,
      optionB: row.option_b,
      optionC: row.option_c,
      optionD: row.option_d,
      difficulty: row.difficulty,
      sourceReference: row.source_reference,
    });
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
  }));

  const topics: PracticeTopicStat[] = (topicsRes.data ?? []).map((t) => ({
    id: t.id,
    subjectId: t.subject_id,
    name: t.name,
    slug: t.slug,
    questionCount: topicCounts.get(t.id) ?? 0,
  }));

  const filtered = filterPracticeQuestions(normalizedQuestions, filters);
  const paginated = paginatePracticeItems(
    filtered,
    filters.page ?? 1,
    filters.pageSize ?? 20
  );

  return {
    configured: true,
    totalPublishedCount: normalizedQuestions.length,
    categories,
    subjects,
    topics,
    questions: paginated.items,
    pagination: {
      page: paginated.page,
      totalPages: paginated.totalPages,
      totalItems: paginated.totalItems,
      pageSize: paginated.pageSize,
    },
    error: null,
  };
}

