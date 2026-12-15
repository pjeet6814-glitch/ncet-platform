/**
 * Core domain types for the examination engine.
 * Designed independently from NCET-specific content so additional entrance
 * examinations (CUET, JEE, NEET) can be supported without schema rewrites.
 */

export type ExamProgramCode = "NCET" | "CUET" | "JEE" | "NEET";

export type ExamMode = "full_length" | "subject_wise" | "chapter_wise";

export type QuestionType = "mcq_single";

export type AnswerOption = "A" | "B" | "C" | "D";

export type DifficultyLevel = "easy" | "medium" | "hard";

export type VerificationStatus = "draft" | "verified" | "approved";

export type PublicationStatus = "unpublished" | "published" | "archived";

export type QuestionVisitStatus =
  | "not_visited"
  | "not_answered"
  | "answered"
  | "marked_for_review"
  | "answered_and_marked_for_review";

export interface ExamProgram {
  id: string;
  code: ExamProgramCode;
  name: string;
  description: string;
  isActive: boolean;
}

export interface Subject {
  id: string;
  programId: string;
  name: string;
  slug: string;
  category: string;
}

export interface Topic {
  id: string;
  subjectId: string;
  name: string;
  slug: string;
}

export interface ExamConfig {
  id: string;
  programCode: ExamProgramCode;
  title: string;
  slug: string;
  mode: ExamMode;
  durationMinutes: number;
  totalQuestions: number;
  positiveMarks: number;
  negativeMarks: number;
  isPublished: boolean;
  instructions: string[];
  createdAt: string;
  updatedAt: string;
}

