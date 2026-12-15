import { describe, expect, it } from "vitest";
import {
  buildBulkCsvTemplate,
  buildErrorReportCsv,
  mapMatrixToBulkRows,
  parseCsvMatrix,
  validateBulkRows,
  type BulkValidationCatalog,
} from "@/lib/admin/bulk-spreadsheet";

const SAMPLE_CATALOG: BulkValidationCatalog = {
  subjects: [
    { id: "sub-1", slug: "teaching-aptitude", name: "Teaching Aptitude" },
    { id: "sub-2", slug: "physics", name: "Physics" },
  ],
  topics: [
    {
      id: "top-1",
      subject_id: "sub-1",
      slug: "classroom-management",
      name: "Classroom Management",
    },
  ],
  exams: [
    {
      id: "exam-1",
      slug: "ncet-demo-4-section-mini-cbt",
      title: "NCET Demo Mini Exam",
    },
  ],
  existingQuestionTexts: new Set(["existing question text already stored"]),
};

describe("bulk-spreadsheet parser and validation", () => {
  it("parses CSV template and validates clean row with zero errors", () => {
    const csv = buildBulkCsvTemplate();
    const matrix = parseCsvMatrix(csv);
    const rows = mapMatrixToBulkRows(matrix);
    expect(rows).toHaveLength(1);

    const validated = validateBulkRows(rows, SAMPLE_CATALOG);
    expect(validated[0]?.errors).toEqual([]);
    expect(validated[0]?.resolvedSubjectId).toBe("sub-1");
    expect(validated[0]?.normalizedCorrectOption).toBe("A");
    expect(validated[0]?.normalizedMarks).toBe(4);
    expect(validated[0]?.normalizedNegativeMarks).toBe(1);
  });

  it("handles quoted commas, escaped quotes, and detects validation & duplicate errors", () => {
    const csv = [
      "subject,topic,difficulty,question_text_en,option_a,option_b,option_c,option_d,correct_option,explanation,image_url",
      'teaching-aptitude,unknown-topic,medium,"What does ""NEP 2020"" specify, first?",A1,B1,C1,D1,Z,"Exp, 1",not-a-url',
      'Physics,,easy,"Existing   question text already stored",A2,B2,C2,D2,B,,',
      'physics,,hard,"Unique physics problem on kinematics?",A3,B3,C3,D3,C,,',
      'physics,,hard,"Unique physics problem on kinematics?",A4,B4,C4,D4,C,,',
    ].join("\n");

    const rows = mapMatrixToBulkRows(parseCsvMatrix(csv));
    expect(rows).toHaveLength(4);
    expect(rows[0]?.question_text_en).toBe('What does "NEP 2020" specify, first?');

    const validated = validateBulkRows(rows, SAMPLE_CATALOG);
    expect(validated[0]?.errors.some((e) => e.includes("Unknown topic"))).toBe(
      true
    );
    expect(validated[0]?.errors.some((e) => e.includes("correct_option"))).toBe(
      true
    );
    expect(validated[0]?.errors.some((e) => e.includes("image_url"))).toBe(true);

    expect(
      validated[1]?.errors.some((e) => e.includes("Duplicate of an existing"))
    ).toBe(true);

    expect(validated[2]?.errors).toEqual([]);
    expect(
      validated[3]?.errors.some((e) =>
        e.includes("Duplicate question text within file")
      )
    ).toBe(true);

    const errCsv = buildErrorReportCsv([
      {
        rowNumber: validated[0]!.rowNumber,
        subject: validated[0]!.subject,
        question_text_en: validated[0]!.question_text_en,
        errors: validated[0]!.errors,
      },
    ]);
    expect(errCsv).toContain("row_number,subject,question_text_en,errors");
    expect(errCsv).toContain("Unknown topic");
  });
});

