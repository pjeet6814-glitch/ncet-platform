import type { PublicExamSummary } from "@/lib/exams/catalogue";

export interface ExamSearchOptions {
  query?: string;
  subject?: string;
}

/**
 * Filters published mock exams by multi-token text search and optional subject name.
 */
export function filterPublishedExams(
  exams: PublicExamSummary[],
  options: ExamSearchOptions
): PublicExamSummary[] {
  const normalizedSubject = options.subject?.trim().toLowerCase() ?? "";
  const tokens = (options.query ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (!normalizedSubject && tokens.length === 0) {
    return exams;
  }

  return exams.filter((exam) => {
    if (
      normalizedSubject &&
      (exam.subjectName ?? "").trim().toLowerCase() !== normalizedSubject
    ) {
      return false;
    }

    if (tokens.length === 0) {
      return true;
    }

    const haystack = [
      exam.title,
      exam.subjectName ?? "",
      exam.description,
      exam.programCode,
      exam.programName,
      exam.slug,
    ]
      .join(" ")
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });
}

/**
 * Extracts a sorted list of distinct subject names present in the exam list.
 */
export function getDistinctExamSubjects(exams: PublicExamSummary[]): string[] {
  const subjects = new Set<string>();
  for (const exam of exams) {
    if (exam.subjectName) {
      subjects.add(exam.subjectName);
    }
  }
  return Array.from(subjects).sort((a, b) => a.localeCompare(b));
}

