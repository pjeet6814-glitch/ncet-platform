import type { QuestionVisitStatus } from "@/types/exam";

export type AnswerOption = "A" | "B" | "C" | "D";

/**
 * Computes the canonical question palette status from selection and review flags.
 */
export function deriveQuestionVisitStatus(options: {
  visited: boolean;
  selectedOption: AnswerOption | null;
  isMarkedForReview: boolean;
}): QuestionVisitStatus {
  const { visited, selectedOption, isMarkedForReview } = options;

  if (!visited && selectedOption === null && !isMarkedForReview) {
    return "not_visited";
  }

  if (selectedOption !== null && isMarkedForReview) {
    return "answered_and_marked_for_review";
  }

  if (selectedOption !== null) {
    return "answered";
  }

  if (isMarkedForReview) {
    return "marked_for_review";
  }

  return "not_answered";
}

/**
 * Counts questions in each of the 5 CBT palette statuses.
 */
export function summarizePaletteStatuses(
  statuses: QuestionVisitStatus[]
): Record<QuestionVisitStatus, number> {
  const summary: Record<QuestionVisitStatus, number> = {
    not_visited: 0,
    not_answered: 0,
    answered: 0,
    marked_for_review: 0,
    answered_and_marked_for_review: 0,
  };

  for (const status of statuses) {
    summary[status] += 1;
  }

  return summary;
}

/**
 * Computes remaining milliseconds against a server-generated deadline using a
 * precomputed server-to-client clock offset (`serverNowMs - clientNowMs`).
 */
export function getRemainingMsFromDeadline(
  expiresAtIso: string,
  clientNowMs: number,
  serverClockOffsetMs = 0
): number {
  const deadlineMs = Date.parse(expiresAtIso);
  if (Number.isNaN(deadlineMs)) {
    return 0;
  }
  const estimatedServerNowMs = clientNowMs + serverClockOffsetMs;
  return Math.max(0, deadlineMs - estimatedServerNowMs);
}

/**
 * Formats milliseconds into HH:MM:SS for the CBT countdown timer.
 */
export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((unit) => String(unit).padStart(2, "0"))
    .join(":");
}

