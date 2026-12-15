import { describe, expect, it } from "vitest";
import { buildQuestionStatsRows } from "@/lib/admin/stats";

describe("buildQuestionStatsRows", () => {
  it("computes % correct, average time, reports count, and flags >90% incorrect and >=3 reports", () => {
    const rows = buildQuestionStatsRows({
      questions: [
        {
          id: "q-hard",
          question_text: "Hard tricky item",
          subject_id: "sub-1",
          topic_id: "top-1",
          verification_status: "approved",
          publication_status: "published",
        },
        {
          id: "q-reported",
          question_text: "Reported item",
          subject_id: "sub-1",
          topic_id: null,
          verification_status: "approved",
          publication_status: "published",
        },
        {
          id: "q-healthy",
          question_text: "Healthy item",
          subject_id: "sub-1",
          topic_id: null,
          verification_status: "approved",
          publication_status: "published",
        },
      ],
      subjects: [{ id: "sub-1", name: "Physics" }],
      topics: [{ id: "top-1", name: "Optics" }],
      responses: [
        // 11 answered for q-hard, 0 correct -> 100% incorrect -> flagged >90% incorrect
        ...Array.from({ length: 11 }, () => ({
          question_id: "q-hard",
          selected_option: "A",
          is_correct: false,
          time_spent_seconds: 60,
        })),
        // 2 answered for q-healthy, 1 correct -> 50% correct -> not flagged
        {
          question_id: "q-healthy",
          selected_option: "B",
          is_correct: true,
          time_spent_seconds: 20,
        },
        {
          question_id: "q-healthy",
          selected_option: "C",
          is_correct: false,
          time_spent_seconds: 40,
        },
      ],
      reports: [
        { question_id: "q-reported", status: "open" },
        { question_id: "q-reported", status: "open" },
        { question_id: "q-reported", status: "resolved" },
      ],
    });

    const hard = rows.find((r) => r.questionId === "q-hard")!;
    expect(hard.attemptsCount).toBe(11);
    expect(hard.pctCorrect).toBe(0);
    expect(hard.pctIncorrect).toBe(100);
    expect(hard.avgTimeSeconds).toBe(60);
    expect(hard.flagReasons.some((f) => f.includes(">90% incorrect"))).toBe(
      true
    );

    const reported = rows.find((r) => r.questionId === "q-reported")!;
    expect(reported.totalReportsCount).toBe(3);
    expect(reported.openReportsCount).toBe(2);
    expect(reported.flagReasons.some((f) => f.includes("3 reports"))).toBe(
      true
    );

    const healthy = rows.find((r) => r.questionId === "q-healthy")!;
    expect(healthy.pctCorrect).toBe(50);
    expect(healthy.avgTimeSeconds).toBe(30);
    expect(healthy.flagReasons).toEqual([]);
  });
});

