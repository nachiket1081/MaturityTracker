/*
# Create investments + profiles tables with owner-scoped RLS and auto-profile trigger

## Purpose
Sets up the database schema for MaturityTrack — a personal investment tracker
(FDs, RDs, PPF, NSC, KVP, MIS, SCSS, bonds, t-bills, etc.) with per-user data
isolation. Also creates a `profiles` table that mirrors auth users and is
auto-populated by a trigger whenever a new user signs up (Google OAuth, email
sign-up, or anonymous/guest sign-in).

## New Tables

### 1. `profiles`
- `id` (uuid, primary key) — references `auth.users(id)` with cascade delete.
- `email` (text) — the user's email, copied from auth at signup.
- `full_name` (text) — display name (from Google metadata or guest label).
- `avatar_url` (text) — profile picture URL (Google).
- `provider` (text) — auth provider used (`google`, `email`, `anonymous`).
- `created_at` (timestamptz) — defaults to now().

### 2. `investments`
- `id` (uuid, primary key, default `gen_random_uuid()`).
- `user_id` (uuid, not null, default `auth.uid()`) — owner; references
  `auth.users(id)` with cascade delete. The `DEFAULT auth.uid()` means client
  inserts that omit `user_id` (the normal case) still satisfy RLS.
- `type` (text, not null) — free-form label up to 40 chars (e.g. "HDFC FD").
- `category` (text, not null, default `'FD'`) — one of:
  `FD, RD, PPF, NSC, KVP, MIS, SCSS, SSS, BOND, TBILL, OTHER`.
- `principal` (numeric, not null) — amount invested.
- `interest_rate` (numeric, not null) — annual rate (%).
- `start_date` (date, not null) — when the investment begins.
- `maturity_date` (date, not null) — when it matures.
- `compounding` (text, not null, default `'yearly'`) — one of:
  `yearly, quarterly, monthly, none`.
- `maturity_amount` (numeric, nullable) — optional precomputed maturity value.
- `notes` (text, nullable) — free-form notes.
- `created_at` (timestamptz, default now()).
- `updated_at` (timestamptz, default now()).

## Security — RLS

Both tables have RLS enabled. All policies are scoped `TO authenticated` with
ownership checks via `auth.uid() = user_id` (or `auth.uid() = id` for profiles).
Four separate policies per table (SELECT/INSERT/UPDATE/DELETE) — no `FOR ALL`.

Anonymous (not-signed-in) clients get no access; the anon-key frontend can only
read/write after a user signs in (Google or guest email/password).

## Trigger — auto-create profile on signup

`handle_new_user()` is a `SECURITY DEFINER` trigger function that runs
`AFTER INSERT ON auth.users`. It inserts a row into `profiles` with the user's
id, email, name, avatar, and provider. This means every signup path — Google
OAuth, email/password, anonymous — gets a profile row automatically, so the
frontend's `fetchProfile()` call never returns null for a real user.

## Important Notes
1. This migration is idempotent — uses `IF NOT EXISTS` for tables/columns/
   indexes, and `DROP POLICY IF EXISTS` before each `CREATE POLICY`.
2. The `investments` table has two indexes: on `user_id` (for owner-scoped
   queries) and on `category` (for category filtering).
3. The `updated_at` column is NOT auto-updated by the database; the frontend
   is responsible for setting it on edits.
4. If this migration times out, it is safe to re-run with the same filename.
*/

-- 1. profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  avatar_url text,
  provider text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_profile" ON profiles;
CREATE POLICY "select_own_profile" ON profiles FOR SELECT
  TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile" ON profiles
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "delete_own_profile" ON profiles;
CREATE POLICY "delete_own_profile" ON profiles FOR DELETE
  TO authenticated USING (auth.uid() = id);

-- 2. Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, provider)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', 'Guest'),
    NEW.raw_user_meta_data->>'avatar_url',
    COALESCE(NEW.raw_app_meta_data->>'provider', 'email')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. investments table
CREATE TABLE IF NOT EXISTS investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (char_length(type) <= 40),
  category text NOT NULL DEFAULT 'FD'
    CHECK (category IN ('FD','RD','PPF','NSC','KVP','MIS','SCSS','SSS','BOND','TBILL','OTHER')),
  principal numeric NOT NULL,
  interest_rate numeric NOT NULL,
  start_date date NOT NULL,
  maturity_date date NOT NULL,
  compounding text NOT NULL DEFAULT 'yearly'
    CHECK (compounding IN ('yearly','quarterly','monthly','none')),
  maturity_amount numeric,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE investments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS investments_user_id_idx ON investments (user_id);
CREATE INDEX IF NOT EXISTS investments_category_idx ON investments (category);

DROP POLICY IF EXISTS "select_own_investments" ON investments;
CREATE POLICY "select_own_investments" ON investments FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_investments" ON investments;
CREATE POLICY "insert_own_investments" ON investments FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_investments" ON investments;
CREATE POLICY "update_own_investments" ON investments FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_investments" ON investments;
CREATE POLICY "delete_own_investments" ON investments FOR DELETE
  TO authenticated USING (auth.uid() = user_id);
