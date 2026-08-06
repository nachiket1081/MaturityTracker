/*
  # Add installment tracking for recurring investments

  1. Changes to `investments`
    - Add `paid_installments` (integer, nullable). Tracks how many periods have actually
      been paid for recurring categories (RD = monthly, PPF/SSS = yearly).
      NULL means "not tracked" — existing investments created before this feature keep
      their old lump-sum total so historical data doesn't silently change.

  2. New table `investment_installments`
    - One row per expected payment period for a recurring investment.
    - `paid` starts false and is toggled by the user from the investment detail screen —
      the app has no way to know a bank deposit actually happened, so this is manual.

  3. Security
    - RLS enabled, scoped to the owning user via `user_id`, matching the pattern used
      for `investments`.
*/

ALTER TABLE investments ADD COLUMN IF NOT EXISTS paid_installments integer;

CREATE TABLE IF NOT EXISTS investment_installments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  investment_id uuid NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_index integer NOT NULL,
  due_date date NOT NULL,
  amount numeric NOT NULL,
  paid boolean NOT NULL DEFAULT false,
  paid_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_installments_investment_id ON investment_installments(investment_id);
CREATE INDEX IF NOT EXISTS idx_installments_due_date ON investment_installments(due_date);

ALTER TABLE investment_installments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own installments"
  ON investment_installments FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own installments"
  ON investment_installments FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own installments"
  ON investment_installments FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own installments"
  ON investment_installments FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
