/*
# Create investments table (single-tenant, no auth)

1. Overview
- This app tracks Fixed Deposit (FD) and Recurring Deposit (RD) debt investments.
- The user records each investment with its type, principal, interest rate, term, start date, and bank/institution.
- The app computes the maturity date and maturity amount, and surfaces upcoming maturities on the dashboard.
- Notifications are scheduled locally on the device 2 days before maturity and on the maturity day itself.

2. New Tables
- `investments`
  - `id` (uuid, primary key)
  - `type` (text, not null): 'FD' or 'RD'
  - `institution` (text, not null): bank or institution name
  - `principal` (numeric, not null): for FD the lump sum deposited; for RD the monthly installment amount
  - `interest_rate` (numeric, not null): annual interest rate in percent (e.g. 7.5)
  - `term_months` (integer, not null): deposit term in months
  - `start_date` (date, not null): date the deposit starts
  - `maturity_date` (date, not null): computed as start_date + term_months
  - `notes` (text, nullable): optional user notes
  - `created_at` (timestamptz, default now())
  - `updated_at` (timestamptz, default now())

3. Indexes
- `investments_maturity_date_idx` on `maturity_date` for fast upcoming-maturity queries.
- `investments_type_idx` on `type` for filtering by FD/RD.

4. Security
- Enable RLS on `investments`.
- Single-tenant app with no sign-in: allow anon + authenticated full CRUD because the data is intentionally shared on the device.

5. Notes
- `maturity_date` is stored to avoid recomputing it on every read and to make upcoming-maturity queries a simple range scan.
- Maturity amount is computed in the app (client side) rather than stored, since FD and RD formulas differ and the app already needs to render them.
*/

CREATE TABLE IF NOT EXISTS investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('FD', 'RD')),
  institution text NOT NULL,
  principal numeric NOT NULL CHECK (principal > 0),
  interest_rate numeric NOT NULL CHECK (interest_rate >= 0),
  term_months integer NOT NULL CHECK (term_months > 0),
  start_date date NOT NULL,
  maturity_date date NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS investments_maturity_date_idx ON investments (maturity_date);
CREATE INDEX IF NOT EXISTS investments_type_idx ON investments (type);

ALTER TABLE investments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_investments" ON investments;
CREATE POLICY "anon_select_investments" ON investments FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_investments" ON investments;
CREATE POLICY "anon_insert_investments" ON investments FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_investments" ON investments;
CREATE POLICY "anon_update_investments" ON investments FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_investments" ON investments;
CREATE POLICY "anon_delete_investments" ON investments FOR DELETE
  TO anon, authenticated USING (true);
