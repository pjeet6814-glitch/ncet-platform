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
 * Loads live published counts across categories, subjects, and topics,
 * and loads stripped question items (without correct_option or explanation)
 * when a subject and topic (or "all") are selected for one-by-one practice.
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

  // Fetch only (subject_id, topic_id) in 1,000-row batches to compute accurate taxonomy counts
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

  // Only load question payloads once a subject and topic (or "all") are selected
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

  let qQuery = admin
    .from("questions")
    .select(
      "id, subject_id, topic_id, question_text, question_image_url, option_a, option_b, option_c, option_d, difficulty, source_reference"
    )
    .eq("verification_status", "approved")
    .eq("publication_status", "published")
    .eq("subject_id", selectedSubjectId)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });

  if (selectedTopicId !== "all") {
    qQuery = qQuery.eq("topic_id", selectedTopicId);
  }

  const { data: qRows, error: qError } = await qQuery;
  if (qError) {
    return {
      configured: true,
      totalPublishedCount,
      categories,
      subjects,
      topics,
      questions: [],
      error: "Unable to load practice questions for this selection.",
    };
  }

  const selectedSubject = subjectMap.get(selectedSubjectId)!;
  const normalized: PracticeQuestionItem[] = (qRows ?? []).map((row) => {
    const topic = row.topic_id ? topicMap.get(row.topic_id) ?? null : null;
    return {
      id: row.id,
      subjectId: selectedSubject.id,
      subjectName: selectedSubject.name,
      sectionCategory: selectedSubject.section_category,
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
    };
  });

  const filteredQuestions = filterPracticeQuestions(normalized, {
    difficulty: filters.difficulty,
    query: filters.query,
  });

  return {
    configured: true,
    totalPublishedCount,
    categories,
    subjects,
    topics,
    questions: filteredQuestions,
    error: null,
  };
}
