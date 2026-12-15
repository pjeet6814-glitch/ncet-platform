import { describe, expect, it } from "vitest";
import {
  filterPracticeQuestions,
  formatCategoryLabel,
  paginatePracticeItems,
  type PracticeQuestionItem,
} from "../filter";

const sampleQuestions: PracticeQuestionItem[] = [
  {
    id: "q1",
    subjectId: "s-chem",
    subjectName: "Chemistry",
    sectionCategory: "domain",
    topicId: "t-electro",
    topicName: "Electrochemistry",
    questionText: "Calculate the molar conductivity of NaCl at infinite dilution.",
    questionImageUrl: null,
    optionA: "126.4",
    optionB: "100.0",
    optionC: "50.2",
    optionD: "210.5",
    difficulty: "medium",
    sourceReference: "NTA NCET 2026 | Chemistry | Code 306 | QID 12313",
  },
  {
    id: "q2",
    subjectId: "s-eng",
    subjectName: "English Language and Literature",
    sectionCategory: "language",
    topicId: "t-rc",
    topicName: "Reading Comprehension",
    questionText: "According to the passage about Ronald Ross, what is true?",
    questionImageUrl: null,
    optionA: "Statement A",
    optionB: "Statement B",
    optionC: "Statement C",
    optionD: "Statement D",
    difficulty: "easy",
    sourceReference: "NTA NCET 2026 | English | Code 101 | QID 12699",
  },
  {
    id: "q3",
    subjectId: "s-gt",
    subjectName: "General Test",
    sectionCategory: "general_test",
    topicId: "t-quant",
    topicName: "Quantitative Aptitude",
    questionText: "Find the compound interest on Rs. 10,000 at 10% for 2 years.",
    questionImageUrl: null,
    optionA: "2100",
    optionB: "2000",
    optionC: "2200",
    optionD: "1900",
    difficulty: "hard",
    sourceReference: "NTA NCET 2026 | General Test | Code 501 | QID 50001",
  },
];

describe("practice filter helpers", () => {
  it("formats section category names cleanly", () => {
    expect(formatCategoryLabel("language")).toBe("Languages");
    expect(formatCategoryLabel("domain")).toBe("Domain Subjects");
    expect(formatCategoryLabel("teaching_aptitude")).toBe("Teaching Aptitude");
    expect(formatCategoryLabel("general_test")).toBe("General Test");
  });

  it("filters by category, subject, topic, difficulty, and search query", () => {
    expect(filterPracticeQuestions(sampleQuestions, { category: "domain" })).toHaveLength(1);
    expect(filterPracticeQuestions(sampleQuestions, { topicId: "t-rc" })).toHaveLength(1);
    expect(filterPracticeQuestions(sampleQuestions, { difficulty: "hard" })).toHaveLength(1);
    expect(
      filterPracticeQuestions(sampleQuestions, { query: "molar conductivity 12313" })
    ).toHaveLength(1);
    expect(
      filterPracticeQuestions(sampleQuestions, { category: "language", difficulty: "hard" })
    ).toHaveLength(0);
  });

  it("paginates items safely and clamps out-of-range page numbers", () => {
    const page1 = paginatePracticeItems(sampleQuestions, 1, 2);
    expect(page1.items.map((q) => q.id)).toEqual(["q1", "q2"]);
    expect(page1.totalPages).toBe(2);

    const clamped = paginatePracticeItems(sampleQuestions, 99, 2);
    expect(clamped.page).toBe(2);
    expect(clamped.items.map((q) => q.id)).toEqual(["q3"]);
  });
});

