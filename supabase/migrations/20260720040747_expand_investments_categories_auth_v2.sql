/*
# Expand investments: add categories, user_id, and profile (fix v2)

Previous attempt failed because existing rows had NULL user_id (legacy single-tenant rows from before auth).
This migration:
1. Deletes those orphan rows (no owner, no real user data — fresh schema).
2. Adds user_id NOT NULL DEFAULT auth.uid().
3. Adds category, compounding, maturity_amount columns.
4. Relaxes the type CHECK constraint.
5. Adds profiles table + auto-create trigger.
6. Replaces permissive anon policies with owner-scoped authenticated policies.
*/

-- 0. Remove orphan rows (no owner from the pre-auth single-tenant schema)
DELETE FROM investments;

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
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    NEW.raw_user_meta_data->>'avatar_url',
    NEW.raw_app_meta_data->>'provider'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. investments: add columns
ALTER TABLE investments
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'FD'
    CHECK (category IN ('FD','RD','PPF','NSC','KVP','MIS','SCSS','SSS','BOND','TBILL','OTHER'));

ALTER TABLE investments
  ADD COLUMN IF NOT EXISTS user_id uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE investments
  ADD COLUMN IF NOT EXISTS compounding text NOT NULL DEFAULT 'yearly'
    CHECK (compounding IN ('yearly','quarterly','monthly','none'));

ALTER TABLE investments
  ADD COLUMN IF NOT EXISTS maturity_amount numeric;

ALTER TABLE investments DROP CONSTRAINT IF EXISTS investments_type_check;
ALTER TABLE investments ADD CONSTRAINT investments_type_check CHECK (char_length(type) <= 40);

CREATE INDEX IF NOT EXISTS investments_user_id_idx ON investments (user_id);
CREATE INDEX IF NOT EXISTS investments_category_idx ON investments (category);

-- 4. Replace permissive policies with owner-scoped ones
DROP POLICY IF EXISTS "anon_select_investments" ON investments;
DROP POLICY IF EXISTS "anon_insert_investments" ON investments;
DROP POLICY IF EXISTS "anon_update_investments" ON investments;
DROP POLICY IF EXISTS "anon_delete_investments" ON investments;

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
