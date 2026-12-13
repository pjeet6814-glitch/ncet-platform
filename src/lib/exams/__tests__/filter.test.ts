import { describe, expect, it } from "vitest";
import type { PublicExamSummary } from "@/lib/exams/catalogue";
import { filterPublishedExams, getDistinctExamSubjects } from "../filter";

const sampleExams: PublicExamSummary[] = [
  {
    id: "1",
    slug: "ncet-2026-chemistry-17-apr-2026-shift-1",
    title: "NCET 2026: Chemistry (17 Apr 2026 — Shift 1)",
    description: "Official NCET 2026 paper — Chemistry (Code 306), 17 Apr 2026, Shift 1.",
    mode: "subject_wise",
    durationMinutes: 45,
    totalQuestions: 28,
    positiveMarks: 4,
    negativeMarks: 1,
    programCode: "NCET",
    programName: "NCET",
    subjectName: "Chemistry",
    startsAt: null,
    endsAt: null,
  },
  {
    id: "2",
    slug: "ncet-2026-chemistry-18-apr-2026-shift-1",
    title: "NCET 2026: Chemistry (18 Apr 2026 — Shift 1)",
    description: "Official NCET 2026 paper — Chemistry (Code 306), 18 Apr 2026, Shift 1.",
    mode: "subject_wise",
    durationMinutes: 45,
    totalQuestions: 28,
    positiveMarks: 4,
    negativeMarks: 1,
    programCode: "NCET",
    programName: "NCET",
    subjectName: "Chemistry",
    startsAt: null,
    endsAt: null,
  },
  {
    id: "3",
    slug: "ncet-2026-english-for-communication-17-apr-2026-shift-2",
    title: "NCET 2026: English for Communication (17 Apr 2026 — Shift 2)",
    description: "Official NCET 2026 paper — Code 114, 17 Apr 2026, Shift 2.",
    mode: "subject_wise",
    durationMinutes: 35,
    totalQuestions: 23,
    positiveMarks: 4,
    negativeMarks: 1,
    programCode: "NCET",
    programName: "NCET",
    subjectName: "English for Communication",
    startsAt: null,
    endsAt: null,
  },
];

describe("filterPublishedExams", () => {
  it("returns all exams when query and subject are empty", () => {
    expect(filterPublishedExams(sampleExams, {})).toHaveLength(3);
  });

  it("matches multi-token queries across title, code, date, and shift", () => {
    const result = filterPublishedExams(sampleExams, { query: "chemistry 18 shift" });
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe("2");

    const codeResult = filterPublishedExams(sampleExams, { query: "114" });
    expect(codeResult).toHaveLength(1);
    expect(codeResult[0]?.id).toBe("3");
  });

  it("filters by subject and combines with query", () => {
    const result = filterPublishedExams(sampleExams, {
      subject: "Chemistry",
      query: "17 apr",
    });
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe("1");
  });

  it("extracts sorted distinct subjects", () => {
    expect(getDistinctExamSubjects(sampleExams)).toEqual([
      "Chemistry",
      "English for Communication",
    ]);
  });
});

