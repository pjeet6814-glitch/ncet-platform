import { describe, expect, it } from "vitest";
import { gradeExamResponses } from "@/lib/exams/grading";

describe("gradeExamResponses", () => {
  it("computes positive, negative, and unanswered totals accurately", () => {
    const result = gradeExamResponses([
      {
        questionId: "q1",
        correctOption: "A",
        selectedOption: "A",
        positiveMarks: 4,
        negativeMarks: 1,
      },
      {
        questionId: "q2",
        correctOption: "B",
        selectedOption: "C",
        positiveMarks: 4,
        negativeMarks: 1,
      },
      {
        questionId: "q3",
        correctOption: "D",
        selectedOption: null,
        positiveMarks: 4,
        negativeMarks: 1,
      },
      {
        questionId: "q4",
        correctOption: "C",
        selectedOption: "B",
        positiveMarks: 2,
        negativeMarks: 0.5,
      },
    ]);

    expect(result.score).toBe(2.5);
    expect(result.maxScore).toBe(14);
    expect(result.correctCount).toBe(1);
    expect(result.incorrectCount).toBe(2);
    expect(result.unansweredCount).toBe(1);
    expect(result.totalQuestions).toBe(4);
    expect(result.outcomes).toEqual([
      { questionId: "q1", isCorrect: true, marksAwarded: 4 },
      { questionId: "q2", isCorrect: false, marksAwarded: -1 },
      { questionId: "q3", isCorrect: null, marksAwarded: 0 },
      { questionId: "q4", isCorrect: false, marksAwarded: -0.5 },
    ]);
  });

  it("handles zero negative marking and empty exam items", () => {
    const zeroNeg = gradeExamResponses([
      {
        questionId: "q1",
        correctOption: "A",
        selectedOption: "D",
        positiveMarks: 1,
        negativeMarks: 0,
      },
    ]);
    expect(zeroNeg.score).toBe(0);
    expect(zeroNeg.incorrectCount).toBe(1);

    const empty = gradeExamResponses([]);
    expect(empty.score).toBe(0);
    expect(empty.maxScore).toBe(0);
    expect(empty.totalQuestions).toBe(0);
  });
});

