-- ============================================================================
-- Migration: 202612120001_schema_grants.sql
-- Purpose: Grant explicit table-level privileges to Supabase API roles
--          (`anon`, `authenticated`, `service_role`) alongside RLS policies.
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Trusted server-side service role (used in server-only admin & exam services)
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Anonymous public read access (filtered by RLS to active/published rows only)
grant select on
  public.exam_programs,
  public.subjects,
  public.topics,
  public.exams,
  public.announcements
to anon;

-- Authenticated student read access + own profile update
-- Note: `public.questions` is intentionally NOT granted to `anon` or
-- `authenticated` so answer keys and explanations remain protected.
grant select on
  public.exam_programs,
  public.subjects,
  public.topics,
  public.exams,
  public.exam_questions,
  public.attempts,
  public.responses,
  public.announcements
to authenticated;

grant select, update on public.profiles to authenticated;

grant execute on function public.is_admin() to authenticated, service_role;

