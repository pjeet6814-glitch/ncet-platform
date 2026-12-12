-- ============================================================================
-- Migration: 202612110002_rls_and_auth_policies.sql
-- Purpose: Auth user provisioning trigger, privilege-escalation guards,
--          and Row Level Security (RLS) policies across all tables.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Security helper: checks whether the authenticated caller is an active admin
-- ----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.is_active = true
  );
$$;

-- ----------------------------------------------------------------------------
-- Auth trigger: automatically provision a student profile on signup.
-- Role is ALWAYS forced to 'student' regardless of client signup metadata.
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
begin
  v_full_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), '');

  insert into public.profiles (id, full_name, email, role, is_active)
  values (
    new.id,
    v_full_name,
    coalesce(new.email, ''),
    'student',
    true
  )
  on conflict (id) do update
    set email = excluded.email;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- Privilege escalation guard: prevent students from changing role/is_active
-- ----------------------------------------------------------------------------
create or replace function public.prevent_profile_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text;
begin
  v_jwt_role := current_setting('request.jwt.claim.role', true);

  -- Allow trusted server-side service role or SQL console migrations
  if v_jwt_role = 'service_role' or auth.uid() is null then
    return new;
  end if;

  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active)
     and not public.is_admin() then
    raise exception 'Insufficient permissions to modify role or active status';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_prevent_escalation on public.profiles;
create trigger trg_profiles_prevent_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_role_escalation();

-- ----------------------------------------------------------------------------
-- Enable Row Level Security on every table
-- ----------------------------------------------------------------------------
alter table public.exam_programs enable row level security;
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.topics enable row level security;
alter table public.exams enable row level security;
alter table public.questions enable row level security;
alter table public.exam_questions enable row level security;
alter table public.attempts enable row level security;
alter table public.responses enable row level security;
alter table public.announcements enable row level security;

-- ----------------------------------------------------------------------------
-- exam_programs policies
-- ----------------------------------------------------------------------------
create policy "Public read active exam programs"
  on public.exam_programs for select
  using (is_active = true or public.is_admin());

create policy "Admins manage exam programs"
  on public.exam_programs for all
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- profiles policies
-- ----------------------------------------------------------------------------
create policy "Users view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

create policy "Users update own profile"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- ----------------------------------------------------------------------------
-- subjects & topics policies
-- ----------------------------------------------------------------------------
create policy "Public read active subjects"
  on public.subjects for select
  using (is_active = true or public.is_admin());

create policy "Admins manage subjects"
  on public.subjects for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Public read active topics"
  on public.topics for select
  using (is_active = true or public.is_admin());

create policy "Admins manage topics"
  on public.topics for all
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- exams policies
-- ----------------------------------------------------------------------------
create policy "Public read published exams"
  on public.exams for select
  using (publication_status = 'published' or public.is_admin());

create policy "Admins manage exams"
  on public.exams for all
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- questions policies (STRICTLY ADMIN-ONLY DIRECT ACCESS)
-- Prevents correct_option and explanation leakage via browser PostgREST calls.
-- Student exam delivery uses server-side queries that strip answer keys.
-- ----------------------------------------------------------------------------
create policy "Admins manage questions"
  on public.questions for all
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- exam_questions policies (order & section metadata only, no answer keys)
-- ----------------------------------------------------------------------------
create policy "Authenticated users read published exam question order"
  on public.exam_questions for select
  using (
    public.is_admin()
    or (
      auth.uid() is not null
      and exists (
        select 1
        from public.exams e
        where e.id = exam_id
          and e.publication_status = 'published'
      )
    )
  );

create policy "Admins manage exam questions"
  on public.exam_questions for all
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- attempts policies
-- Students can read only their own attempts. All mutations (create with
-- server-generated deadline, submit, grade) happen via validated server routes.
-- ----------------------------------------------------------------------------
create policy "Students read own attempts"
  on public.attempts for select
  using (auth.uid() = student_id or public.is_admin());

create policy "Admins manage attempts"
  on public.attempts for all
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- responses policies
-- Students can read only responses belonging to their own attempts.
-- Mutations execute via server endpoints after ownership and deadline checks.
-- ----------------------------------------------------------------------------
create policy "Students read own responses"
  on public.responses for select
  using (
    public.is_admin()
    or exists (
      select 1
      from public.attempts a
      where a.id = attempt_id
        and a.student_id = auth.uid()
    )
  );

create policy "Admins manage responses"
  on public.responses for all
  using (public.is_admin())
  with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- announcements policies
-- ----------------------------------------------------------------------------
create policy "Public read published announcements"
  on public.announcements for select
  using (is_published = true or public.is_admin());

create policy "Admins manage announcements"
  on public.announcements for all
  using (public.is_admin())
  with check (public.is_admin());

