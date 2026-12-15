import ExcelJS from "exceljs";
import type { AnswerOption } from "@/types/exam";

export const BULK_TEMPLATE_COLUMNS = [
  "exam",
  "section",
  "subject",
  "topic",
  "difficulty",
  "question_text_en",
  "question_text_hi",
  "option_a",
  "option_b",
  "option_c",
  "option_d",
  "option_a_hi",
  "option_b_hi",
  "option_c_hi",
  "option_d_hi",
  "correct_option",
  "explanation",
  "marks",
  "negative_marks",
  "image_url",
] as const;

export interface BulkRawRowInput {
  rowNumber: number;
  skip?: boolean;
  exam: string;
  section: string;
  subject: string;
  topic: string;
  difficulty: string;
  question_text_en: string;
  question_text_hi: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_a_hi: string;
  option_b_hi: string;
  option_c_hi: string;
  option_d_hi: string;
  correct_option: string;
  explanation: string;
  marks: string;
  negative_marks: string;
  image_url: string;
}

export interface BulkValidatedRow extends BulkRawRowInput {
  errors: string[];
  resolvedSubjectId: string | null;
  resolvedTopicId: string | null;
  resolvedExamId: string | null;
  normalizedDifficulty: "easy" | "medium" | "hard";
  normalizedCorrectOption: AnswerOption | null;
  normalizedMarks: number | null;
  normalizedNegativeMarks: number | null;
}

export interface BulkValidationCatalog {
  subjects: Array<{ id: string; slug: string; name: string }>;
  topics: Array<{ id: string; subject_id: string; slug: string; name: string }>;
  exams: Array<{ id: string; slug: string; title: string }>;
  existingQuestionTexts: Set<string>;
}

const HEADER_ALIASES: Record<string, keyof BulkRawRowInput> = {
  exam: "exam",
  exam_slug: "exam",
  section: "section",
  subject: "subject",
  subject_slug: "subject",
  topic: "topic",
  topic_slug: "topic",
  difficulty: "difficulty",
  question_text_en: "question_text_en",
  question_text: "question_text_en",
  question: "question_text_en",
  question_text_hi: "question_text_hi",
  option_a: "option_a",
  option_b: "option_b",
  option_c: "option_c",
  option_d: "option_d",
  option_a_en: "option_a",
  option_b_en: "option_b",
  option_c_en: "option_c",
  option_d_en: "option_d",
  option_a_hi: "option_a_hi",
  option_b_hi: "option_b_hi",
  option_c_hi: "option_c_hi",
  option_d_hi: "option_d_hi",
  correct_option: "correct_option",
  correct_answer: "correct_option",
  answer: "correct_option",
  explanation: "explanation",
  marks: "marks",
  positive_marks: "marks",
  negative_marks: "negative_marks",
  image_url: "image_url",
  question_image_url: "image_url",
};

export function normalizeHeaderKey(raw: string): keyof BulkRawRowInput | null {
  const cleaned = raw
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return HEADER_ALIASES[cleaned] ?? null;
}

export function normalizeQuestionTextForDupCheck(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

function createEmptyRow(rowNumber: number): BulkRawRowInput {
  return {
    rowNumber,
    skip: false,
    exam: "",
    section: "",
    subject: "",
    topic: "",
    difficulty: "medium",
    question_text_en: "",
    question_text_hi: "",
    option_a: "",
    option_b: "",
    option_c: "",
    option_d: "",
    option_a_hi: "",
    option_b_hi: "",
    option_c_hi: "",
    option_d_hi: "",
    correct_option: "",
    explanation: "",
    marks: "",
    negative_marks: "",
    image_url: "",
  };
}

/**
 * RFC-4180 CSV parser supporting quoted commas, escaped quotes (""), and multiline values.
 */
export function parseCsvMatrix(text: string): string[][] {
  const normalized = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (normalized[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

export function mapMatrixToBulkRows(matrix: string[][]): BulkRawRowInput[] {
  if (matrix.length < 2) return [];
  const headerKeys = matrix[0].map((cell) => normalizeHeaderKey(cell));
  const result: BulkRawRowInput[] = [];

  for (let rIdx = 1; rIdx < matrix.length; rIdx += 1) {
    const cells = matrix[rIdx];
    if (!cells.some((c) => c.trim().length > 0)) continue;

    const item = createEmptyRow(rIdx + 1);
    for (let cIdx = 0; cIdx < headerKeys.length; cIdx += 1) {
      const key = headerKeys[cIdx];
      if (!key || key === "rowNumber" || key === "skip") continue;
      item[key] = (cells[cIdx] ?? "").trim();
    }
    if (!item.difficulty) {
      item.difficulty = "medium";
    }
    result.push(item);
  }

  return result;
}

function extractExcelCellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value).trim();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "object") {
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text ?? "").join("").trim();
    }
    if ("text" in value && typeof value.text === "string") {
      return value.text.trim();
    }
    if ("result" in value && value.result !== undefined) {
      return String(value.result).trim();
    }
  }
  return String(value).trim();
}

export async function parseXlsxToBulkRows(
  arrayBuffer: ArrayBuffer
): Promise<BulkRawRowInput[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];

  const matrix: string[][] = [];
  let maxCols = 0;

  sheet.eachRow({ includeEmpty: false }, (row) => {
    const colCount = Math.max(maxCols, row.cellCount);
    maxCols = colCount;
    const rowValues: string[] = [];
    for (let c = 1; c <= colCount; c += 1) {
      rowValues.push(extractExcelCellText(row.getCell(c).value));
    }
    matrix.push(rowValues);
  });

  return mapMatrixToBulkRows(matrix);
}

export function validateBulkRows(
  rows: BulkRawRowInput[],
  catalog: BulkValidationCatalog
): BulkValidatedRow[] {
  const subjectLookup = new Map<string, string>();
  for (const s of catalog.subjects) {
    subjectLookup.set(s.slug.trim().toLowerCase(), s.id);
    subjectLookup.set(s.name.trim().toLowerCase(), s.id);
  }

  const topicLookup = new Map<string, string>();
  for (const t of catalog.topics) {
    topicLookup.set(`${t.subject_id}:${t.slug.trim().toLowerCase()}`, t.id);
    topicLookup.set(`${t.subject_id}:${t.name.trim().toLowerCase()}`, t.id);
  }

  const examLookup = new Map<string, string>();
  for (const e of catalog.exams) {
    examLookup.set(e.slug.trim().toLowerCase(), e.id);
    examLookup.set(e.title.trim().toLowerCase(), e.id);
  }

  const seenInFile = new Map<string, number>();

  return rows.map((row) => {
    const errors: string[] = [];

    const subjectKey = row.subject.trim().toLowerCase();
    const resolvedSubjectId = subjectKey
      ? subjectLookup.get(subjectKey) ?? null
      : null;
    if (!row.subject.trim()) {
      errors.push("Missing subject.");
    } else if (!resolvedSubjectId) {
      errors.push(`Unknown subject "${row.subject}".`);
    }

    let resolvedTopicId: string | null = null;
    if (row.topic.trim()) {
      if (resolvedSubjectId) {
        resolvedTopicId =
          topicLookup.get(
            `${resolvedSubjectId}:${row.topic.trim().toLowerCase()}`
          ) ?? null;
        if (!resolvedTopicId) {
          errors.push(
            `Unknown topic "${row.topic}" for subject "${row.subject}".`
          );
        }
      }
    }

    let resolvedExamId: string | null = null;
    if (row.exam.trim()) {
      resolvedExamId =
        examLookup.get(row.exam.trim().toLowerCase()) ?? null;
      if (!resolvedExamId) {
        errors.push(`Unknown exam "${row.exam}".`);
      }
    }

    const qText = row.question_text_en.trim();
    if (qText.length < 5) {
      errors.push("question_text_en must be at least 5 characters.");
    } else {
      const normQ = normalizeQuestionTextForDupCheck(qText);
      if (catalog.existingQuestionTexts.has(normQ)) {
        errors.push("Duplicate of an existing question in the question bank.");
      } else {
        const firstSeenRow = seenInFile.get(normQ);
        if (firstSeenRow !== undefined && !row.skip) {
          errors.push(
            `Duplicate question text within file (first seen at row ${firstSeenRow}).`
          );
        } else if (!row.skip) {
          seenInFile.set(normQ, row.rowNumber);
        }
      }
    }

    if (!row.option_a.trim()) errors.push("Missing option_a.");
    if (!row.option_b.trim()) errors.push("Missing option_b.");
    if (!row.option_c.trim()) errors.push("Missing option_c.");
    if (!row.option_d.trim()) errors.push("Missing option_d.");

    const optUpper = row.correct_option.trim().toUpperCase();
    const normalizedCorrectOption: AnswerOption | null =
      optUpper === "A" ||
      optUpper === "B" ||
      optUpper === "C" ||
      optUpper === "D"
        ? optUpper
        : null;
    if (!normalizedCorrectOption) {
      errors.push('correct_option must be "A", "B", "C", or "D".');
    }

    const diffLower = row.difficulty.trim().toLowerCase();
    let normalizedDifficulty: "easy" | "medium" | "hard" = "medium";
    if (!diffLower || diffLower === "medium" || diffLower === "moderate") {
      normalizedDifficulty = "medium";
    } else if (diffLower === "easy") {
      normalizedDifficulty = "easy";
    } else if (diffLower === "hard") {
      normalizedDifficulty = "hard";
    } else {
      errors.push('difficulty must be "easy", "medium", or "hard".');
    }

    let normalizedMarks: number | null = null;
    if (row.marks.trim()) {
      const parsedMarks = Number(row.marks);
      if (!Number.isFinite(parsedMarks) || parsedMarks < 0 || parsedMarks > 100) {
        errors.push("marks must be a number between 0 and 100.");
      } else {
        normalizedMarks = parsedMarks;
      }
    }

    let normalizedNegativeMarks: number | null = null;
    if (row.negative_marks.trim()) {
      const parsedNeg = Number(row.negative_marks);
      if (!Number.isFinite(parsedNeg) || parsedNeg < 0 || parsedNeg > 100) {
        errors.push("negative_marks must be a number between 0 and 100.");
      } else {
        normalizedNegativeMarks = parsedNeg;
      }
    }

    if (row.image_url.trim()) {
      try {
        const parsedUrl = new URL(row.image_url.trim());
        if (
          parsedUrl.protocol !== "https:" &&
          parsedUrl.protocol !== "http:"
        ) {
          errors.push("image_url must use http or https.");
        }
      } catch {
        errors.push("image_url is not a valid URL.");
      }
    }

    return {
      ...row,
      errors,
      resolvedSubjectId,
      resolvedTopicId,
      resolvedExamId,
      normalizedDifficulty,
      normalizedCorrectOption,
      normalizedMarks,
      normalizedNegativeMarks,
    };
  });
}

function escapeCsvCell(value: string): string {
  if (
    value.includes(",") ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r")
  ) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildBulkCsvTemplate(): string {
  const sampleRow = [
    "",
    "Teaching Aptitude",
    "teaching-aptitude",
    "",
    "medium",
    "Which formative assessment strategy gives immediate feedback during classroom teaching?",
    "कक्षा शिक्षण के दौरान कौन सी रचनात्मक मूल्यांकन रणनीति तत्काल प्रतिपुष्टि देती है?",
    "Diagnostic exit tickets and concept checks",
    "Annual board grading only",
    "Unannounced end-of-year ranking",
    "Memorizing definitions without discussion",
    "नैदानिक एग्जिट टिकट और अवधारणा जांच",
    "केवल वार्षिक बोर्ड ग्रेडिंग",
    "अघोषित वर्षांत रैंकिंग",
    "चर्चा के बिना परिभाषाएं याद करना",
    "A",
    "Formative checks during instruction help identify misconceptions immediately.",
    "4",
    "1",
    "",
  ];
  return [
    BULK_TEMPLATE_COLUMNS.join(","),
    sampleRow.map(escapeCsvCell).join(","),
  ].join("\n");
}

export async function buildBulkXlsxTemplate(): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("NCET Questions Template");
  sheet.addRow([...BULK_TEMPLATE_COLUMNS]);
  sheet.addRow([
    "",
    "Teaching Aptitude",
    "teaching-aptitude",
    "",
    "medium",
    "Which formative assessment strategy gives immediate feedback during classroom teaching?",
    "कक्षा शिक्षण के दौरान कौन सी रचनात्मक मूल्यांकन रणनीति तत्काल प्रतिपुष्टि देती है?",
    "Diagnostic exit tickets and concept checks",
    "Annual board grading only",
    "Unannounced end-of-year ranking",
    "Memorizing definitions without discussion",
    "नैदानिक एग्जिट टिकट और अवधारणा जांच",
    "केवल वार्षिक बोर्ड ग्रेडिंग",
    "अघोषित वर्षांत रैंकिंग",
    "चर्चा के बिना परिभाषाएं याद करना",
    "A",
    "Formative checks during instruction help identify misconceptions immediately.",
    "4",
    "1",
    "",
  ]);
  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}

export function buildErrorReportCsv(
  errorRows: Array<{
    rowNumber: number;
    subject: string;
    question_text_en: string;
    errors: string[];
  }>
): string {
  const header = ["row_number", "subject", "question_text_en", "errors"].join(
    ","
  );
  const lines = errorRows.map((item) =>
    [
      String(item.rowNumber),
      escapeCsvCell(item.subject),
      escapeCsvCell(item.question_text_en),
      escapeCsvCell(item.errors.join("; ")),
    ].join(",")
  );
  return [header, ...lines].join("\n");
}

