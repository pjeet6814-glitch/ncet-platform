import { z } from "zod";
import type {
  PublicationStatus,
  VerificationStatus,
} from "@/types/exam";

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const examProgramSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Program code must be at least 2 characters.")
    .max(24, "Program code must be 24 characters or fewer.")
    .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, numbers, - or _ only."),
  name: z
    .string()
    .trim()
    .min(2, "Program name is required.")
    .max(120, "Program name is too long."),
  description: z.string().trim().max(500).default(""),
});

export const subjectSchema = z.object({
  programId: z.string().uuid("Select an exam program."),
  name: z
    .string()
    .trim()
    .min(2, "Subject name must be at least 2 characters.")
    .max(120, "Subject name is too long."),
  slug: z.string().trim().optional(),
  sectionCategory: z
    .string()
    .trim()
    .min(2, "Section category is required.")
    .max(60),
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const topicSchema = z.object({
  subjectId: z.string().uuid("Select a subject."),
  name: z
    .string()
    .trim()
    .min(2, "Topic name must be at least 2 characters.")
    .max(120, "Topic name is too long."),
  slug: z.string().trim().optional(),
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const questionSchema = z.object({
  id: z.string().uuid().optional(),
  subjectId: z.string().uuid("Select a subject."),
  topicId: z
    .string()
    .uuid()
    .optional()
    .or(z.literal(""))
    .transform((val) => (val ? val : null)),
  questionText: z
    .string()
    .trim()
    .min(5, "Question text must be at least 5 characters.")
    .max(5000, "Question text is too long."),
  questionImageUrl: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .transform((val) => (val ? val : null))
    .refine(
      (val) => {
        if (!val) return true;
        try {
          const parsed = new URL(val);
          return parsed.protocol === "https:" || parsed.protocol === "http:";
        } catch {
          return false;
        }
      },
      { message: "Image URL must be a valid http(s) URL." }
    ),
  optionA: z.string().trim().min(1, "Option A is required.").max(1000),
  optionB: z.string().trim().min(1, "Option B is required.").max(1000),
  optionC: z.string().trim().min(1, "Option C is required.").max(1000),
  optionD: z.string().trim().min(1, "Option D is required.").max(1000),
  correctOption: z.enum(["A", "B", "C", "D"]),
  explanation: z.string().trim().max(5000).default(""),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  sourceReference: z.string().trim().max(300).default(""),
});

export const examCreateSchema = z.object({
  programId: z.string().uuid("Select an exam program."),
  subjectId: z
    .string()
    .uuid()
    .optional()
    .or(z.literal(""))
    .transform((val) => (val ? val : null)),
  topicId: z
    .string()
    .uuid()
    .optional()
    .or(z.literal(""))
    .transform((val) => (val ? val : null)),
  title: z
    .string()
    .trim()
    .min(3, "Exam title must be at least 3 characters.")
    .max(160),
  slug: z.string().trim().optional(),
  description: z.string().trim().max(1000).default(""),
  mode: z.enum(["full_length", "subject_wise", "chapter_wise"]),
  durationMinutes: z.coerce
    .number()
    .int()
    .min(1, "Duration must be at least 1 minute.")
    .max(600, "Duration cannot exceed 600 minutes."),
  totalQuestions: z.coerce
    .number()
    .int()
    .min(1, "Total questions must be at least 1.")
    .max(500),
  positiveMarks: z.coerce.number().min(0).max(100).default(4),
  negativeMarks: z.coerce.number().min(0).max(100).default(1),
  instructionsText: z.string().trim().max(4000).default(""),
});

export const assignExamQuestionSchema = z.object({
  examId: z.string().uuid(),
  questionId: z.string().uuid(),
  sectionLabel: z.string().trim().max(100).default(""),
});

export const bulkQuestionItemSchema = z.object({
  subjectSlug: z
    .string()
    .trim()
    .min(1, "subjectSlug is required."),
  topicSlug: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .transform((val) => (val ? val : null)),
  questionText: z
    .string()
    .trim()
    .min(5, "questionText must be at least 5 characters.")
    .max(5000, "questionText is too long."),
  questionImageUrl: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .transform((val) => (val ? val : null))
    .refine(
      (val) => {
        if (!val) return true;
        try {
          const parsed = new URL(val);
          return parsed.protocol === "https:" || parsed.protocol === "http:";
        } catch {
          return false;
        }
      },
      { message: "questionImageUrl must be a valid http(s) URL." }
    ),
  optionA: z.string().trim().min(1, "optionA is required.").max(1000),
  optionB: z.string().trim().min(1, "optionB is required.").max(1000),
  optionC: z.string().trim().min(1, "optionC is required.").max(1000),
  optionD: z.string().trim().min(1, "optionD is required.").max(1000),
  correctOption: z.enum(["A", "B", "C", "D"]),
  explanation: z.string().trim().max(5000).default(""),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  sourceReference: z
    .string()
    .trim()
    .min(3, "sourceReference is required for traceability (e.g. NTA NCET 2024).")
    .max(300),
});

export const bulkQuestionImportSchema = z
  .array(bulkQuestionItemSchema)
  .min(1, "Provide at least 1 question object in the JSON array.")
  .max(100, "Maximum 100 questions can be imported per batch.");

export type BulkQuestionItemInput = z.infer<typeof bulkQuestionItemSchema>;

export function parseBulkQuestionJson(
  rawJson: string
):
  | { ok: true; items: BulkQuestionItemInput[] }
  | { ok: false; message: string } {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      message: "Invalid JSON syntax. Paste a JSON array of question objects.",
    };
  }

  const validated = bulkQuestionImportSchema.safeParse(parsedJson);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0];
    const indexPart =
      typeof firstIssue?.path[0] === "number"
        ? `Item #${firstIssue.path[0] + 1}`
        : "Import payload";
    const fieldPart =
      firstIssue?.path[1] !== undefined ? ` (${String(firstIssue.path[1])})` : "";
    return {
      ok: false,
      message: `${indexPart}${fieldPart}: ${firstIssue?.message ?? "Invalid question item."}`,
    };
  }

  return { ok: true, items: validated.data };
}

export type QuestionWorkflowAction =
  | "verify"
  | "approve"
  | "return_to_draft"
  | "publish"
  | "unpublish"
  | "archive";

/**
 * Pure editorial state machine enforcing:
 * draft -> verified -> approved -> published.
 * Unapproved questions can never be published.
 */
export function resolveQuestionWorkflowTransition(
  currentVerification: VerificationStatus,
  currentPublication: PublicationStatus,
  action: QuestionWorkflowAction
):
  | {
      ok: true;
      nextVerification: VerificationStatus;
      nextPublication: PublicationStatus;
    }
  | { ok: false; message: string } {
  switch (action) {
    case "verify":
      return {
        ok: true,
        nextVerification: "verified",
        nextPublication:
          currentPublication === "published"
            ? "unpublished"
            : currentPublication,
      };
    case "approve":
      if (currentVerification === "draft") {
        return {
          ok: false,
          message: "Question must be verified before it can be approved.",
        };
      }
      return {
        ok: true,
        nextVerification: "approved",
        nextPublication: currentPublication,
      };
    case "return_to_draft":
      return {
        ok: true,
        nextVerification: "draft",
        nextPublication: "unpublished",
      };
    case "publish":
      if (currentVerification !== "approved") {
        return {
          ok: false,
          message: "Only approved questions can be published.",
        };
      }
      return {
        ok: true,
        nextVerification: currentVerification,
        nextPublication: "published",
      };
    case "unpublish":
      return {
        ok: true,
        nextVerification: currentVerification,
        nextPublication: "unpublished",
      };
    case "archive":
      return {
        ok: true,
        nextVerification: currentVerification,
        nextPublication: "archived",
      };
  }
}

