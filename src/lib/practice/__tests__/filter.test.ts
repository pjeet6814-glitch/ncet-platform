import { describe, expect, it } from "vitest";
import {
  filterPracticeQuestions,
  formatCategoryLabel,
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
    subjectId: "s-chem",
    subjectName: "Chemistry",
    sectionCategory: "domain",
    topicId: "t-kinetics",
    topicName: "Chemical Kinetics",
    questionText: "The unit of rate constant for a first-order reaction is:",
    questionImageUrl: null,
    optionA: "s⁻¹",
    optionB: "mol L⁻¹ s⁻¹",
    optionC: "L mol⁻¹ s⁻¹",
    optionD: "mol⁻¹ L s⁻¹",
    difficulty: "easy",
    sourceReference: "NTA NCET 2026 | Chemistry | Code 306 | QID 12316",
  },
  {
    id: "q3",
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
];

describe("practice filter helpers", () => {
  it("formats section category names cleanly", () => {
    expect(formatCategoryLabel("language")).toBe("Languages");
    expect(formatCategoryLabel("domain")).toBe("Domain Subjects");
    expect(formatCategoryLabel("teaching_aptitude")).toBe("Teaching Aptitude");
    expect(formatCategoryLabel("general_test")).toBe("General Test");
  });

  it("filters by subject and treats topicId='all' as all topics in that subject", () => {
    expect(
      filterPracticeQuestions(sampleQuestions, {
        subjectId: "s-chem",
        topicId: "all",
      })
    ).toHaveLength(2);

    expect(
      filterPracticeQuestions(sampleQuestions, {
        subjectId: "s-chem",
        topicId: "t-kinetics",
      }).map((q) => q.id)
    ).toEqual(["q2"]);
  });

  it("filters by difficulty and keyword query", () => {
    expect(
      filterPracticeQuestions(sampleQuestions, { difficulty: "medium" })
    ).toHaveLength(1);
    expect(
      filterPracticeQuestions(sampleQuestions, { query: "first-order 12316" })
    ).toHaveLength(1);
  });
});
