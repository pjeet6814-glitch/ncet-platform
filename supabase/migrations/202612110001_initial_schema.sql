-- ============================================================================
-- Migration: 202612110001_initial_schema.sql
-- Purpose: Core relational PostgreSQL schema for the multi-exam mock platform
--          (launching with NCET, extensible to CUET, JEE, NEET).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Shared updated_at trigger helper
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. exam_programs (allows NCET, CUET, JEE, NEET without schema rewrites)
-- ----------------------------------------------------------------------------
create table if not exists public.exam_programs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint exam_programs_code_check check (char_length(trim(code)) between 2 and 24)
);

create trigger trg_exam_programs_updated_at
  before update on public.exam_programs
  for each row execute function public.set_updated_at();

insert into public.exam_programs (code, name, description, is_active)
values (
  'NCET',
  'National Common Entrance Test (NCET)',
  'Entrance examination for the 4-Year Integrated Teacher Education Programme (ITEP).',
  true
)
on conflict (code) do nothing;

-- ----------------------------------------------------------------------------
-- 2. profiles (linked 1:1 with auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  role text not null default 'student',
  target_exam_code text not null default 'NCET',
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint profiles_role_check check (role in ('student', 'admin')),
  constraint profiles_email_unique unique (email)
);

create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_created_at on public.profiles (created_at desc);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. subjects
-- ----------------------------------------------------------------------------
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.exam_programs(id) on delete restrict,
  name text not null,
  slug text not null,
  section_category text not null default 'domain',
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint subjects_program_slug_unique unique (program_id, slug),
  constraint subjects_display_order_check check (display_order >= 0)
);

create index if not exists idx_subjects_program_id on public.subjects (program_id);

create trigger trg_subjects_updated_at
  before update on public.subjects
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. topics (supports chapter-wise practice tests)
-- ----------------------------------------------------------------------------
create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  name text not null,
  slug text not null,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint topics_subject_slug_unique unique (subject_id, slug),
  constraint topics_display_order_check check (display_order >= 0)
);

create index if not exists idx_topics_subject_id on public.topics (subject_id);

create trigger trg_topics_updated_at
  before update on public.topics
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. exams
-- ----------------------------------------------------------------------------
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.exam_programs(id) on delete restrict,
  subject_id uuid references public.subjects(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  title text not null,
  slug text not null unique,
  description text not null default '',
  mode text not null,
  duration_minutes integer not null,
  total_questions integer not null,
  positive_marks numeric(5,2) not null default 4.00,
  negative_marks numeric(5,2) not null default 1.00,
  instructions jsonb not null default '[]'::jsonb,
  publication_status text not null default 'unpublished',
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint exams_mode_check check (mode in ('full_length', 'subject_wise', 'chapter_wise')),
  constraint exams_duration_check check (duration_minutes > 0),
  constraint exams_total_questions_check check (total_questions > 0),
  constraint exams_positive_marks_check check (positive_marks >= 0),
  constraint exams_negative_marks_check check (negative_marks >= 0),
  constraint exams_publication_status_check check (publication_status in ('unpublished', 'published', 'archived')),
  constraint exams_window_check check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create index if not exists idx_exams_program_status on public.exams (program_id, publication_status);
create index if not exists idx_exams_mode on public.exams (mode);

create trigger trg_exams_updated_at
  before update on public.exams
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. questions (with editorial verification workflow before publication)
-- ----------------------------------------------------------------------------
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete restrict,
  topic_id uuid references public.topics(id) on delete set null,
  question_text text not null,
  question_image_url text,
  question_type text not null default 'mcq_single',
  option_a text not null,
  option_b text not null,
  option_c text not null,
  option_d text not null,
  correct_option text not null,
  explanation text not null default '',
  difficulty text not null default 'medium',
  source_reference text not null default '',
  verification_status text not null default 'draft',
  publication_status text not null default 'unpublished',
  created_by uuid references public.profiles(id) on delete set null,
  verified_by uuid references public.profiles(id) on delete set null,
  approved_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  approved_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint questions_type_check check (question_type in ('mcq_single')),
  constraint questions_correct_option_check check (correct_option in ('A', 'B', 'C', 'D')),
  constraint questions_difficulty_check check (difficulty in ('easy', 'medium', 'hard')),
  constraint questions_verification_check check (verification_status in ('draft', 'verified', 'approved')),
  constraint questions_publication_check check (publication_status in ('unpublished', 'published', 'archived')),
  constraint questions_publish_requires_approval check (
    publication_status <> 'published' or verification_status = 'approved'
  )
);

create index if not exists idx_questions_subject_topic on public.questions (subject_id, topic_id);
create index if not exists idx_questions_workflow on public.questions (verification_status, publication_status);

create trigger trg_questions_updated_at
  before update on public.questions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. exam_questions (ordered question assignment per exam)
-- ----------------------------------------------------------------------------
create table if not exists public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  question_order integer not null,
  section_label text not null default '',
  positive_marks_override numeric(5,2),
  negative_marks_override numeric(5,2),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint exam_questions_order_check check (question_order > 0),
  constraint exam_questions_positive_override_check check (positive_marks_override is null or positive_marks_override >= 0),
  constraint exam_questions_negative_override_check check (negative_marks_override is null or negative_marks_override >= 0),
  constraint exam_questions_exam_question_unique unique (exam_id, question_id),
  constraint exam_questions_exam_order_unique unique (exam_id, question_order)
);

create index if not exists idx_exam_questions_exam_order on public.exam_questions (exam_id, question_order);

create trigger trg_exam_questions_updated_at
  before update on public.exam_questions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. attempts (server-generated deadlines and server-side grading totals)
-- ----------------------------------------------------------------------------
create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete restrict,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'in_progress',
  started_at timestamptz not null default timezone('utc', now()),
  expires_at timestamptz not null,
  submitted_at timestamptz,
  score numeric(7,2),
  max_score numeric(7,2),
  correct_count integer not null default 0,
  incorrect_count integer not null default 0,
  unanswered_count integer not null default 0,
  total_questions integer not null default 0,
  graded_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint attempts_status_check check (status in ('in_progress', 'submitted', 'auto_submitted', 'expired')),
  constraint attempts_deadline_check check (expires_at > started_at),
  constraint attempts_counts_check check (
    correct_count >= 0 and incorrect_count >= 0 and unanswered_count >= 0 and total_questions >= 0
  )
);

create index if not exists idx_attempts_student_created on public.attempts (student_id, created_at desc);
create index if not exists idx_attempts_exam_student on public.attempts (exam_id, student_id);
create index if not exists idx_attempts_status_expires on public.attempts (status, expires_at);

create trigger trg_attempts_updated_at
  before update on public.attempts
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. responses (per-question student answer state and post-submit grading)
-- ----------------------------------------------------------------------------
create table if not exists public.responses (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  selected_option text,
  visit_status text not null default 'not_visited',
  is_marked_for_review boolean not null default false,
  is_correct boolean,
  marks_awarded numeric(5,2),
  answered_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint responses_selected_option_check check (
    selected_option is null or selected_option in ('A', 'B', 'C', 'D')
  ),
  constraint responses_visit_status_check check (
    visit_status in (
      'not_visited',
      'not_answered',
      'answered',
      'marked_for_review',
      'answered_and_marked_for_review'
    )
  ),
  constraint responses_attempt_question_unique unique (attempt_id, question_id)
);

create index if not exists idx_responses_attempt_id on public.responses (attempt_id);

create trigger trg_responses_updated_at
  before update on public.responses
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. announcements
-- ----------------------------------------------------------------------------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  program_id uuid references public.exam_programs(id) on delete set null,
  title text not null,
  body text not null,
  is_published boolean not null default false,
  published_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_announcements_published on public.announcements (is_published, published_at desc);

create trigger trg_announcements_updated_at
  before update on public.announcements
  for each row execute function public.set_updated_at();

