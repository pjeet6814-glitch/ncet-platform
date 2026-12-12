# Deployment Guide (Vercel + Supabase + GitHub)

## 1. Apply Database Migrations
In your production Supabase project (**SQL Editor**), apply the migrations in `supabase/migrations/` in exact order:
1. `202612110001_initial_schema.sql`
2. `202612110002_rls_and_auth_policies.sql`
3. `202612120001_schema_grants.sql`
4. `202612120002_ncet_taxonomy_seed.sql`

*(Ensure `.env.local` is never committed—`.gitignore` already ignores `.env*`.)*

## 2. Configure Vercel Environment Variables
In Vercel **Project Settings → Environment Variables**, configure for Production and Preview:

| Variable | Visibility | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Base Supabase URL (`https://<ref>.supabase.co`, without `/rest/v1/`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase `anon` / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server Secret | Used strictly inside server-only services (`server-only` guarded) |
| `NEXT_PUBLIC_APP_URL` | Public | Canonical production origin (`https://your-domain.vercel.app`) |

## 3. Configure Supabase Auth URLs & Email SMTP
1. In Supabase **Authentication → URL Configuration**:
   - **Site URL**: `https://your-domain.vercel.app`
   - **Redirect URLs**: `https://your-domain.vercel.app/auth/callback` (and `http://localhost:3000/auth/callback` for local dev)
2. Before public launch, configure custom SMTP under **Authentication → SMTP Settings** so student verification emails are not throttled by Supabase's built-in rate limit.

## 4. Promote Founder Administrator Account
After registering your founder account through `/register`, promote it once in the Supabase **SQL Editor**:

```sql
update public.profiles
set role = 'admin'
where email = 'founder@yourdomain.com';
```

## 5. Pre-Deployment & Post-Deployment Checks
Run locally before pushing to GitHub:

```powershell
npm run lint
npx tsc --noEmit
npm test
npm run build
npm run test:e2e
```

After deploying to Vercel, verify `GET https://your-domain.vercel.app/api/health` returns `200` with `supabasePublicConfigured: true` and `supabaseAdminConfigured: true`.

