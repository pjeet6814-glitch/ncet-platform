export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "student" | "admin";

export interface Database {
  public: {
    Tables: {
      exam_programs: {
        Row: {
          id: string;
          code: string;
          name: string;
          description: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          name: string;
          description?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          description?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          role: UserRole;
          target_exam_code: string;
          phone: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          email: string;
          role?: UserRole;
          target_exam_code?: string;
          phone?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          role?: UserRole;
          target_exam_code?: string;
          phone?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      subjects: {
        Row: {
          id: string;
          program_id: string;
          name: string;
          slug: string;
          section_category: string;
          display_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          program_id: string;
          name: string;
          slug: string;
          section_category?: string;
          display_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          program_id?: string;
          name?: string;
          slug?: string;
          section_category?: string;
          display_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      topics: {
        Row: {
          id: string;
          subject_id: string;
          name: string;
          slug: string;
          display_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          subject_id: string;
          name: string;
          slug: string;
          display_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          subject_id?: string;
          name?: string;
          slug?: string;
          display_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      exams: {
        Row: {
          id: string;
          program_id: string;
          subject_id: string | null;
          topic_id: string | null;
          title: string;
          slug: string;
          description: string;
          mode: "full_length" | "subject_wise" | "chapter_wise";
          duration_minutes: number;
          total_questions: number;
          positive_marks: number;
          negative_marks: number;
          instructions: Json;
          section_configs: Json;
          is_custom_retry: boolean;
          owner_student_id: string | null;
          publication_status: "unpublished" | "published" | "archived";
          starts_at: string | null;
          ends_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          program_id: string;
          subject_id?: string | null;
          topic_id?: string | null;
          title: string;
          slug: string;
          description?: string;
          mode: "full_length" | "subject_wise" | "chapter_wise";
          duration_minutes: number;
          total_questions: number;
          positive_marks?: number;
          negative_marks?: number;
          instructions?: Json;
          section_configs?: Json;
          is_custom_retry?: boolean;
          owner_student_id?: string | null;
          publication_status?: "unpublished" | "published" | "archived";
          starts_at?: string | null;
          ends_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          program_id?: string;
          subject_id?: string | null;
          topic_id?: string | null;
          title?: string;
          slug?: string;
          description?: string;
          mode?: "full_length" | "subject_wise" | "chapter_wise";
          duration_minutes?: number;
          total_questions?: number;
          positive_marks?: number;
          negative_marks?: number;
          instructions?: Json;
          section_configs?: Json;
          is_custom_retry?: boolean;
          owner_student_id?: string | null;
          publication_status?: "unpublished" | "published" | "archived";
          starts_at?: string | null;
          ends_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      questions: {
        Row: {
          id: string;
          subject_id: string;
          topic_id: string | null;
          question_text: string;
          question_text_hi: string | null;
          question_image_url: string | null;
          question_type: "mcq_single";
          option_a: string;
          option_b: string;
          option_c: string;
          option_d: string;
          option_a_hi: string | null;
          option_b_hi: string | null;
          option_c_hi: string | null;
          option_d_hi: string | null;
          correct_option: "A" | "B" | "C" | "D";
          explanation: string;
          difficulty: "easy" | "medium" | "hard";
          source_reference: string;
          verification_status: "draft" | "verified" | "approved";
          publication_status: "unpublished" | "published" | "archived";
          created_by: string | null;
          verified_by: string | null;
          approved_by: string | null;
          verified_at: string | null;
          approved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          subject_id: string;
          topic_id?: string | null;
          question_text: string;
          question_text_hi?: string | null;
          question_image_url?: string | null;
          question_type?: "mcq_single";
          option_a: string;
          option_b: string;
          option_c: string;
          option_d: string;
          option_a_hi?: string | null;
          option_b_hi?: string | null;
          option_c_hi?: string | null;
          option_d_hi?: string | null;
          correct_option: "A" | "B" | "C" | "D";
          explanation?: string;
          difficulty?: "easy" | "medium" | "hard";
          source_reference?: string;
          verification_status?: "draft" | "verified" | "approved";
          publication_status?: "unpublished" | "published" | "archived";
          created_by?: string | null;
          verified_by?: string | null;
          approved_by?: string | null;
          verified_at?: string | null;
          approved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          subject_id?: string;
          topic_id?: string | null;
          question_text?: string;
          question_text_hi?: string | null;
          question_image_url?: string | null;
          question_type?: "mcq_single";
          option_a?: string;
          option_b?: string;
          option_c?: string;
          option_d?: string;
          option_a_hi?: string | null;
          option_b_hi?: string | null;
          option_c_hi?: string | null;
          option_d_hi?: string | null;
          correct_option?: "A" | "B" | "C" | "D";
          explanation?: string;
          difficulty?: "easy" | "medium" | "hard";
          source_reference?: string;
          verification_status?: "draft" | "verified" | "approved";
          publication_status?: "unpublished" | "published" | "archived";
          created_by?: string | null;
          verified_by?: string | null;
          approved_by?: string | null;
          verified_at?: string | null;
          approved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      exam_questions: {
        Row: {
          id: string;
          exam_id: string;
          question_id: string;
          question_order: number;
          section_label: string;
          positive_marks_override: number | null;
          negative_marks_override: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          exam_id: string;
          question_id: string;
          question_order: number;
          section_label?: string;
          positive_marks_override?: number | null;
          negative_marks_override?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          exam_id?: string;
          question_id?: string;
          question_order?: number;
          section_label?: string;
          positive_marks_override?: number | null;
          negative_marks_override?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      attempts: {
        Row: {
          id: string;
          exam_id: string;
          student_id: string;
          status: "in_progress" | "submitted" | "auto_submitted" | "expired";
          started_at: string;
          expires_at: string;
          submitted_at: string | null;
          score: number | null;
          max_score: number | null;
          correct_count: number;
          incorrect_count: number;
          unanswered_count: number;
          total_questions: number;
          last_question_index: number;
          section_timers: Json;
          result_snapshot: Json | null;
          parent_attempt_id: string | null;
          graded_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          exam_id: string;
          student_id: string;
          status?: "in_progress" | "submitted" | "auto_submitted" | "expired";
          started_at?: string;
          expires_at: string;
          submitted_at?: string | null;
          score?: number | null;
          max_score?: number | null;
          correct_count?: number;
          incorrect_count?: number;
          unanswered_count?: number;
          total_questions?: number;
          last_question_index?: number;
          section_timers?: Json;
          result_snapshot?: Json | null;
          parent_attempt_id?: string | null;
          graded_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          exam_id?: string;
          student_id?: string;
          status?: "in_progress" | "submitted" | "auto_submitted" | "expired";
          started_at?: string;
          expires_at?: string;
          submitted_at?: string | null;
          score?: number | null;
          max_score?: number | null;
          correct_count?: number;
          incorrect_count?: number;
          unanswered_count?: number;
          total_questions?: number;
          last_question_index?: number;
          section_timers?: Json;
          result_snapshot?: Json | null;
          parent_attempt_id?: string | null;
          graded_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      responses: {
        Row: {
          id: string;
          attempt_id: string;
          question_id: string;
          selected_option: "A" | "B" | "C" | "D" | null;
          visit_status:
            | "not_visited"
            | "not_answered"
            | "answered"
            | "marked_for_review"
            | "answered_and_marked_for_review";
          is_marked_for_review: boolean;
          time_spent_seconds: number;
          is_correct: boolean | null;
          marks_awarded: number | null;
          answered_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          attempt_id: string;
          question_id: string;
          selected_option?: "A" | "B" | "C" | "D" | null;
          visit_status?:
            | "not_visited"
            | "not_answered"
            | "answered"
            | "marked_for_review"
            | "answered_and_marked_for_review";
          is_marked_for_review?: boolean;
          time_spent_seconds?: number;
          is_correct?: boolean | null;
          marks_awarded?: number | null;
          answered_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          attempt_id?: string;
          question_id?: string;
          selected_option?: "A" | "B" | "C" | "D" | null;
          visit_status?:
            | "not_visited"
            | "not_answered"
            | "answered"
            | "marked_for_review"
            | "answered_and_marked_for_review";
          is_marked_for_review?: boolean;
          time_spent_seconds?: number;
          is_correct?: boolean | null;
          marks_awarded?: number | null;
          answered_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      announcements: {
        Row: {
          id: string;
          program_id: string | null;
          title: string;
          body: string;
          is_published: boolean;
          published_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          program_id?: string | null;
          title: string;
          body: string;
          is_published?: boolean;
          published_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          program_id?: string | null;
          title?: string;
          body?: string;
          is_published?: boolean;
          published_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      question_bookmarks: {
        Row: {
          id: string;
          student_id: string;
          question_id: string;
          note: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          question_id: string;
          note?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          question_id?: string;
          note?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      question_reports: {
        Row: {
          id: string;
          question_id: string;
          attempt_id: string | null;
          student_id: string;
          reason:
            | "wrong_answer_key"
            | "wrong_question"
            | "unclear"
            | "typo"
            | "other";
          details: string;
          status: "open" | "resolved";
          admin_notes: string;
          resolved_by: string | null;
          resolved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          attempt_id?: string | null;
          student_id: string;
          reason:
            | "wrong_answer_key"
            | "wrong_question"
            | "unclear"
            | "typo"
            | "other";
          details?: string;
          status?: "open" | "resolved";
          admin_notes?: string;
          resolved_by?: string | null;
          resolved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          question_id?: string;
          attempt_id?: string | null;
          student_id?: string;
          reason?:
            | "wrong_answer_key"
            | "wrong_question"
            | "unclear"
            | "typo"
            | "other";
          details?: string;
          status?: "open" | "resolved";
          admin_notes?: string;
          resolved_by?: string | null;
          resolved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type ExamRow = Database["public"]["Tables"]["exams"]["Row"];
export type SubjectRow = Database["public"]["Tables"]["subjects"]["Row"];
export type TopicRow = Database["public"]["Tables"]["topics"]["Row"];
export type AttemptRow = Database["public"]["Tables"]["attempts"]["Row"];
export type AnnouncementRow = Database["public"]["Tables"]["announcements"]["Row"];
export type QuestionBookmarkRow =
  Database["public"]["Tables"]["question_bookmarks"]["Row"];
export type QuestionReportRow =
  Database["public"]["Tables"]["question_reports"]["Row"];

