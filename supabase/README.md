# Database Migrations & Supabase Setup

## Applying Migrations

Apply the SQL files in `supabase/migrations/` in chronological order using the Supabase CLI or the Supabase SQL Editor:

1. `202612110001_initial_schema.sql` — Creates `exam_programs`, `profiles`, `subjects`, `topics`, `exams`, `questions`, `exam_questions`, `attempts`, `responses`, `announcements`, constraints, indexes, and `updated_at` triggers.
2. `202612110002_rls_and_auth_policies.sql` — Enables Row Level Security on every table, provisions `profiles` on user signup (`role = 'student'`), blocks self-promotion to `admin`, and restricts direct `questions` access to admins so answer keys are never exposed prior to submission.
3. `202612120001_schema_grants.sql` — Grants explicit least-privilege table permissions to `anon`, `authenticated`, and `service_role` alongside the RLS policies.
4. `202612120002_ncet_taxonomy_seed.sql` — Idempotently seeds structural NCET subjects (Languages, Teaching Aptitude, General Test, and Domain subjects) and foundational syllabus topics. Contains no student records and no published questions.

## Promoting the First Administrator

New accounts created through `/register` always receive `role = 'student'`. To promote a founder account to administrator, run the following in the Supabase SQL Editor (running as `postgres` / service role):

```sql
update public.profiles
set role = 'admin'
where email = 'founder@example.com';
```

Never hardcode admin credentials or expose `SUPABASE_SERVICE_ROLE_KEY` in frontend code.

