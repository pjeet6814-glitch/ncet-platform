-- ============================================================================
-- Migration: 202612150001_nta_cbt_analytics_and_review.sql
-- Purpose: Backward-compatible schema additions for:
--   - Bilingual English/Hindi questions
--   - Section-wise exam configuration & custom retry attempts
--   - Attempt resume index, section timers, and frozen result snapshots
--   - Per-question response time tracking
--   - Student question bookmarks (with notes) & question issue reports
-- ============================================================================

-- 1. Bilingual Hindi support on questions
alter table public.questions
  add column if not exists question_text_hi text,
  add column if not exists option_a_hi text,
  add column if not exists option_b_hi text,
  add column if not exists option_c_hi text,
  add column if not exists option_d_hi text;

-- 2. Section-wise configuration and private retry exams on exams
alter table public.exams
  add column if not exists section_configs jsonb not null default '[]'::jsonb,
  add column if not exists is_custom_retry boolean not null default false,
  add column if not exists owner_student_id uuid references public.profiles(id) on delete cascade;

create index if not exists idx_exams_custom_owner
  on public.exams (owner_student_id, publication_status)
  where is_custom_retry = true;

-- Update exams RLS so custom retry exams stay private to owner/admin
drop policy if exists "Public read published exams" on public.exams;
create policy "Public read published exams"
  on public.exams for select
  using (
    (publication_status = 'published' and is_custom_retry = false)
    or owner_student_id = auth.uid()
    or public.is_admin()
  );

-- 3. Resume state, section timers, result snapshot, and active-attempt uniqueness
-- Clean up any historical duplicate in_progress rows before creating unique partial index
with ranked_active as (
  select
    id,
    row_number() over (
      partition by student_id, exam_id
      order by created_at desc
    ) as rn
  from public.attempts
  where status = 'in_progress'
)
update public.attempts
set status = 'expired',
    submitted_at = coalesce(submitted_at, timezone('utc', now()))
where id in (select id from ranked_active where rn > 1);

alter table public.attempts
  add column if not exists last_question_index integer not null default 0,
  add column if not exists section_timers jsonb not null default '{}'::jsonb,
  add column if not exists result_snapshot jsonb,
  add column if not exists parent_attempt_id uuid references public.attempts(id) on delete set null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'attempts_last_question_index_check'
  ) then
    alter table public.attempts
      add constraint attempts_last_question_index_check
      check (last_question_index >= 0);
  end if;
end $$;

create unique index if not exists idx_attempts_one_active_per_student_exam
  on public.attempts (student_id, exam_id)
  where status = 'in_progress';

-- 4. Per-question time tracking on responses
alter table public.responses
  add column if not exists time_spent_seconds integer not null default 0;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'responses_time_spent_check'
  ) then
    alter table public.responses
      add constraint responses_time_spent_check
      check (time_spent_seconds >= 0);
  end if;
end $$;

-- 5. question_bookmarks (student personal bookmarks and notes)
create table if not exists public.question_bookmarks (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint question_bookmarks_student_question_unique unique (student_id, question_id)
);

create index if not exists idx_question_bookmarks_student_created
  on public.question_bookmarks (student_id, created_at desc);

drop trigger if exists trg_question_bookmarks_updated_at on public.question_bookmarks;
create trigger trg_question_bookmarks_updated_at
  before update on public.question_bookmarks
  for each row execute function public.set_updated_at();

alter table public.question_bookmarks enable row level security;

drop policy if exists "Students manage own bookmarks" on public.question_bookmarks;
create policy "Students manage own bookmarks"
  on public.question_bookmarks for all
  using (auth.uid() = student_id or public.is_admin())
  with check (auth.uid() = student_id or public.is_admin());

-- 6. question_reports (student issue reports reviewed by admins)
create table if not exists public.question_reports (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  attempt_id uuid references public.attempts(id) on delete set null,
  student_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  details text not null default '',
  status text not null default 'open',
  admin_notes text not null default '',
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint question_reports_reason_check check (
    reason in ('wrong_answer_key', 'wrong_question', 'unclear', 'typo', 'other')
  ),
  constraint question_reports_status_check check (
    status in ('open', 'resolved')
  )
);

create index if not exists idx_question_reports_question_status
  on public.question_reports (question_id, status);
create index if not exists idx_question_reports_status_created
  on public.question_reports (status, created_at desc);

drop trigger if exists trg_question_reports_updated_at on public.question_reports;
create trigger trg_question_reports_updated_at
  before update on public.question_reports
  for each row execute function public.set_updated_at();

alter table public.question_reports enable row level security;

drop policy if exists "Students read own reports" on public.question_reports;
create policy "Students read own reports"
  on public.question_reports for select
  using (auth.uid() = student_id or public.is_admin());

drop policy if exists "Students create own reports" on public.question_reports;
create policy "Students create own reports"
  on public.question_reports for insert
  with check (auth.uid() = student_id);

drop policy if exists "Admins manage question reports" on public.question_reports;
create policy "Admins manage question reports"
  on public.question_reports for all
  using (public.is_admin())
  with check (public.is_admin());

-- 7. Privileges for new tables
grant select, insert, update, delete on public.question_bookmarks to authenticated;
grant select, insert on public.question_reports to authenticated;
grant all privileges on public.question_bookmarks, public.question_reports to service_role;

-- ============================================================================
-- Reversible Rollback Reference (manual execution only if reverting Phase 1):
-- drop table if exists public.question_reports cascade;
-- drop table if exists public.question_bookmarks cascade;
-- drop index if exists public.idx_attempts_one_active_per_student_exam;
-- alter table public.responses drop column if exists time_spent_seconds;
-- alter table public.attempts drop column if exists last_question_index, drop column if exists section_timers, drop column if exists result_snapshot, drop column if exists parent_attempt_id;
-- alter table public.exams drop column if exists section_configs, drop column if exists is_custom_retry, drop column if exists owner_student_id;
-- alter table public.questions drop column if exists question_text_hi, drop column if exists option_a_hi, drop column if exists option_b_hi, drop column if exists option_c_hi, drop column if exists option_d_hi;
-- ============================================================================

