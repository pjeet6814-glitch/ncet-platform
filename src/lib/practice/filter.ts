export const PRACTICE_CATEGORIES = [
  { value: "language", label: "Languages" },
  { value: "domain", label: "Domain Subjects" },
  { value: "teaching_aptitude", label: "Teaching Aptitude" },
  { value: "general_test", label: "General Test" },
] as const;

export type PracticeCategoryValue = (typeof PRACTICE_CATEGORIES)[number]["value"];

export function formatCategoryLabel(category: string): string {
  const match = PRACTICE_CATEGORIES.find((c) => c.value === category);
  if (match) return match.label;
  return category
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export interface PracticeQuestionItem {
  id: string;
  subjectId: string;
  subjectName: string;
  sectionCategory: string;
  topicId: string | null;
  topicName: string | null;
  questionText: string;
  questionImageUrl: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  difficulty: "easy" | "medium" | "hard";
  sourceReference: string;
}

export interface PracticeFilterInput {
  category?: string;
  subjectId?: string;
  topicId?: string;
  difficulty?: string;
  query?: string;
}

/**
 * Filters published practice questions by subject category, subject, topic,
 * difficulty level, and multi-token keyword search.
 */
export function filterPracticeQuestions(
  questions: PracticeQuestionItem[],
  filters: PracticeFilterInput
): PracticeQuestionItem[] {
  const category = filters.category?.trim() || "";
  const subjectId = filters.subjectId?.trim() || "";
  const topicId = filters.topicId?.trim() || "";
  const difficulty = filters.difficulty?.trim() || "";
  const tokens = (filters.query ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return questions.filter((q) => {
    if (category && q.sectionCategory !== category) return false;
    if (subjectId && q.subjectId !== subjectId) return false;
    if (topicId && q.topicId !== topicId) return false;
    if (difficulty && q.difficulty !== difficulty) return false;

    if (tokens.length > 0) {
      const haystack = [
        q.questionText,
        q.optionA,
        q.optionB,
        q.optionC,
        q.optionD,
        q.subjectName,
        q.topicName ?? "",
        q.sourceReference,
      ]
        .join(" ")
        .toLowerCase();

      if (!tokens.every((token) => haystack.includes(token))) {
        return false;
      }
    }

    return true;
  });
}

export function paginatePracticeItems<T>(
  items: T[],
  requestedPage: number,
  pageSize = 20
): {
  items: T[];
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
} {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const page = Math.min(Math.max(1, Math.floor(requestedPage || 1)), totalPages);
  const start = (page - 1) * safeSize;

  return {
    items: items.slice(start, start + safeSize),
    page,
    totalPages,
    totalItems,
    pageSize: safeSize,
  };
}

