import { z } from "zod";

export const answerOptionSchema = z.enum(["A", "B", "C", "D"]);

export const visitStatusSchema = z.enum([
  "not_visited",
  "not_answered",
  "answered",
  "marked_for_review",
  "answered_and_marked_for_review",
]);

export const saveResponseSchema = z.object({
  questionId: z.string().uuid("Invalid question identifier."),
  selectedOption: answerOptionSchema.nullable(),
  isMarkedForReview: z.boolean(),
  visited: z.boolean().default(true),
});

export type SaveResponsePayload = z.infer<typeof saveResponseSchema>;

