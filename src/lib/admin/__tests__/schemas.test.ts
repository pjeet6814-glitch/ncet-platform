import { describe, expect, it } from "vitest";
import {
  parseBulkQuestionJson,
  questionSchema,
  resolveQuestionWorkflowTransition,
  slugifyText,
} from "@/lib/admin/schemas";

describe("slugifyText", () => {
  it("normalizes names to clean URL slugs", () => {
    expect(slugifyText("Teaching Aptitude & Pedagogy!")).toBe(
      "teaching-aptitude-pedagogy"
    );
    expect(slugifyText("  NCET Full Mock #1  ")).toBe("ncet-full-mock-1");
  });
});

describe("resolveQuestionWorkflowTransition", () => {
  it("prevents publishing draft or verified questions", () => {
    const fromDraft = resolveQuestionWorkflowTransition(
      "draft",
      "unpublished",
      "publish"
    );
    expect(fromDraft.ok).toBe(false);

    const fromVerified = resolveQuestionWorkflowTransition(
      "verified",
      "unpublished",
      "publish"
    );
    expect(fromVerified.ok).toBe(false);
  });

  it("prevents approving directly from draft without verification", () => {
    const res = resolveQuestionWorkflowTransition(
      "draft",
      "unpublished",
      "approve"
    );
    expect(res.ok).toBe(false);
  });

  it("supports full draft -> verified -> approved -> published pipeline", () => {
    const step1 = resolveQuestionWorkflowTransition(
      "draft",
      "unpublished",
      "verify"
    );
    expect(step1).toEqual({
      ok: true,
      nextVerification: "verified",
      nextPublication: "unpublished",
    });

    const step2 = resolveQuestionWorkflowTransition(
      "verified",
      "unpublished",
      "approve"
    );
    expect(step2).toEqual({
      ok: true,
      nextVerification: "approved",
      nextPublication: "unpublished",
    });

    const step3 = resolveQuestionWorkflowTransition(
      "approved",
      "unpublished",
      "publish"
    );
    expect(step3).toEqual({
      ok: true,
      nextVerification: "approved",
      nextPublication: "published",
    });
  });

  it("unpublishes when returned to draft", () => {
    const res = resolveQuestionWorkflowTransition(
      "approved",
      "published",
      "return_to_draft"
    );
    expect(res).toEqual({
      ok: true,
      nextVerification: "draft",
      nextPublication: "unpublished",
    });
  });
});

describe("questionSchema", () => {
  it("rejects non-http image URLs", () => {
    const res = questionSchema.safeParse({
      subjectId: "00000000-0000-0000-0000-000000000001",
      questionText: "What is 2 + 2?",
      questionImageUrl: "javascript:alert(1)",
      optionA: "3",
      optionB: "4",
      optionC: "5",
      optionD: "6",
      correctOption: "B",
    });
    expect(res.success).toBe(false);
  });
});

describe("parseBulkQuestionJson", () => {
  it("parses valid JSON array with required sourceReference", () => {
    const res = parseBulkQuestionJson(
      JSON.stringify([
        {
          subjectSlug: "teaching-aptitude",
          topicSlug: "learner-characteristics-needs",
          questionText: "Sample verified prompt text?",
          optionA: "Option 1",
          optionB: "Option 2",
          optionC: "Option 3",
          optionD: "Option 4",
          correctOption: "A",
          explanation: "Verified explanation.",
          difficulty: "medium",
          sourceReference: "NTA NCET Official Paper",
        },
      ])
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.items).toHaveLength(1);
      expect(res.items[0]?.subjectSlug).toBe("teaching-aptitude");
    }
  });

  it("rejects items missing sourceReference or invalid JSON", () => {
    expect(parseBulkQuestionJson("{bad json").ok).toBe(false);

    const missingSource = parseBulkQuestionJson(
      JSON.stringify([
        {
          subjectSlug: "english",
          questionText: "Sample question prompt?",
          optionA: "A",
          optionB: "B",
          optionC: "C",
          optionD: "D",
          correctOption: "B",
          sourceReference: "",
        },
      ])
    );
    expect(missingSource.ok).toBe(false);
    if (!missingSource.ok) {
      expect(missingSource.message).toContain("Item #1 (sourceReference)");
    }
  });
});

