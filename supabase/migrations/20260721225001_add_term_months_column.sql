/*
# Add term_months column to investments table

## Purpose
The application code expects a `term_months` column in the investments table
to store the investment term in months. This column was removed during a schema
migration but is still required by the frontend code.

## Changes
- Add `term_months` (integer, not null) column to `investments` table
- Set a default value of 12 months for existing rows
- Add a check constraint: term_months > 0
*/

ALTER TABLE investments
ADD COLUMN IF NOT EXISTS term_months integer NOT NULL DEFAULT 12
  CHECK (term_months > 0);

-- If you want to remove the default constraint after the migration:
-- ALTER TABLE investments ALTER COLUMN term_months DROP DEFAULT;
