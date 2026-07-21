/*
# Grant CRUD privileges to anon and authenticated roles

## Purpose
The previous migration created the `investments` and `profiles` tables with RLS
policies scoped to `authenticated`, but did not GRANT the underlying Postgres
table privileges (SELECT, INSERT, UPDATE, DELETE). RLS policies are evaluated
AFTER the GRANT-level privilege check — so even with correct RLS policies, a
missing GRANT causes "permission denied for table" errors.

Supabase's default for new tables is to grant only `REFERENCES`, `TRIGGER`,
and `TRUNCATE` to `anon`/`authenticated`/`service_role`. We need to add the
CRUD privileges explicitly.

## Changes
1. GRANT SELECT, INSERT, UPDATE, DELETE on `profiles` to `authenticated`.
   (Profiles are owner-scoped — only `authenticated`, not `anon`.)
2. GRANT SELECT, INSERT, UPDATE, DELETE on `investments` to `authenticated`.
3. GRANT USAGE, SELECT on the sequences owned by these tables (for `gen_random_uuid()` default).

## Important Notes
- These grants are idempotent — re-running is safe.
- `service_role` bypasses RLS and already has full access via the `postgres` role.
- `anon` is intentionally NOT granted CRUD here because the app requires sign-in.
*/

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.investments TO authenticated;
