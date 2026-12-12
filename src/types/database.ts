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
          question_image_url: string | null;
          question_type: "mcq_single";
          option_a: string;
          option_b: string;
          option_c: string;
          option_d: string;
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
          question_image_url?: string | null;
          question_type?: "mcq_single";
          option_a: string;
          option_b: string;
          option_c: string;
          option_d: string;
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
          question_image_url?: string | null;
          question_type?: "mcq_single";
          option_a?: string;
          option_b?: string;
          option_c?: string;
          option_d?: string;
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

