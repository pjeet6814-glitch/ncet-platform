import { summarizePaletteStatuses } from "@/lib/exams/palette";
import type { QuestionVisitStatus } from "@/types/exam";

export interface ExamSectionConfig {
  label: string;
  questionCount?: number;
  durationMinutes?: number | null;
}

export interface SectionQuestionSummaryInput {
  questionId: string;
  order: number;
  sectionLabel: string;
  visitStatus: QuestionVisitStatus;
}

export interface ExamSectionGroup {
  label: string;
  startIndex: number;
  endIndex: number;
  questionCount: number;
  answeredCount: number;
  notAnsweredCount: number;
  markedCount: number;
  notVisitedCount: number;
  durationMinutes: number | null;
}

/**
 * Normalizes raw JSONB section_configs from PostgreSQL safely.
 */
export function parseSectionConfigs(raw: unknown): ExamSectionConfig[] {
  if (!Array.isArray(raw)) return [];
  const parsed: ExamSectionConfig[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const label = typeof obj.label === "string" ? obj.label.trim() : "";
    if (!label) continue;
    const questionCount =
      typeof obj.questionCount === "number" && obj.questionCount > 0
        ? Math.floor(obj.questionCount)
        : undefined;
    const durationMinutes =
      typeof obj.durationMinutes === "number" && obj.durationMinutes > 0
        ? Math.floor(obj.durationMinutes)
        : null;
    parsed.push({ label, questionCount, durationMinutes });
  }
  return parsed;
}

/**
 * Groups ordered exam questions into contiguous/labeled sections with per-section
 * palette counts for the NTA section bar and Submit Confirmation summary.
 */
export function buildExamSectionGroups(
  questions: SectionQuestionSummaryInput[],
  configs: ExamSectionConfig[] = []
): ExamSectionGroup[] {
  if (questions.length === 0) return [];

  const configMap = new Map(configs.map((c) => [c.label, c]));
  const groupsMap = new Map<
    string,
    { label: string; indices: number[]; statuses: QuestionVisitStatus[] }
  >();

  questions.forEach((q, idx) => {
    const label = q.sectionLabel.trim() || "General";
    let entry = groupsMap.get(label);
    if (!entry) {
      entry = { label, indices: [], statuses: [] };
      groupsMap.set(label, entry);
    }
    entry.indices.push(idx);
    entry.statuses.push(q.visitStatus);
  });

  // Preserve configured section order when available, followed by any remaining labels
  const orderedLabels: string[] = [];
  for (const cfg of configs) {
    if (groupsMap.has(cfg.label) && !orderedLabels.includes(cfg.label)) {
      orderedLabels.push(cfg.label);
    }
  }
  for (const label of groupsMap.keys()) {
    if (!orderedLabels.includes(label)) {
      orderedLabels.push(label);
    }
  }

  return orderedLabels.map((label) => {
    const group = groupsMap.get(label)!;
    const counts = summarizePaletteStatuses(group.statuses);
    const cfg = configMap.get(label);
    return {
      label,
      startIndex: group.indices[0] ?? 0,
      endIndex: group.indices[group.indices.length - 1] ?? 0,
      questionCount: group.indices.length,
      answeredCount:
        counts.answered + counts.answered_and_marked_for_review,
      notAnsweredCount: counts.not_answered,
      markedCount:
        counts.marked_for_review + counts.answered_and_marked_for_review,
      notVisitedCount: counts.not_visited,
      durationMinutes: cfg?.durationMinutes ?? null,
    };
  });
}

