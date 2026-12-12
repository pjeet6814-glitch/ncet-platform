import type { AnswerOption } from "@/lib/exams/palette";

export interface GradableQuestionItem {
  questionId: string;
  correctOption: AnswerOption;
  selectedOption: AnswerOption | null;
  positiveMarks: number;
  negativeMarks: number;
}

export interface GradedQuestionOutcome {
  questionId: string;
  isCorrect: boolean | null;
  marksAwarded: number;
}

export interface ExamGradingSummary {
  score: number;
  maxScore: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  totalQuestions: number;
  outcomes: GradedQuestionOutcome[];
}

function roundToTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Pure server-side grading calculator supporting configurable positive marks,
 * negative marks, and per-question overrides independently of NCET content.
 */
export function gradeExamResponses(
  items: GradableQuestionItem[]
): ExamGradingSummary {
  let score = 0;
  let maxScore = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const outcomes: GradedQuestionOutcome[] = items.map((item) => {
    const positive = Math.max(0, item.positiveMarks);
    const negative = Math.max(0, item.negativeMarks);
    maxScore += positive;

    if (item.selectedOption === null) {
      unansweredCount += 1;
      return {
        questionId: item.questionId,
        isCorrect: null,
        marksAwarded: 0,
      };
    }

    if (item.selectedOption === item.correctOption) {
      correctCount += 1;
      score += positive;
      return {
        questionId: item.questionId,
        isCorrect: true,
        marksAwarded: roundToTwoDecimals(positive),
      };
    }

    incorrectCount += 1;
    score -= negative;
    return {
      questionId: item.questionId,
      isCorrect: false,
      marksAwarded: roundToTwoDecimals(-negative),
    };
  });

  return {
    score: roundToTwoDecimals(score),
    maxScore: roundToTwoDecimals(maxScore),
    correctCount,
    incorrectCount,
    unansweredCount,
    totalQuestions: items.length,
    outcomes,
  };
}

