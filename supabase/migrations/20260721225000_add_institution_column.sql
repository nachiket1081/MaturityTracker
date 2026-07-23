/*
# Add institution column to investments table

## Purpose
The application code expects an `institution` column in the investments table
to store the financial institution name (e.g., "HDFC Bank", "ICICI", etc.).
This column was missing from the initial schema.

## Changes
- Add `institution` (text, not null) column to `investments` table
- Set a default value of empty string for existing rows
- Add a check constraint to limit length to 100 chars
*/

ALTER TABLE investments
ADD COLUMN IF NOT EXISTS institution text NOT NULL DEFAULT ''
  CHECK (char_length(institution) <= 100);

-- If you want to remove the default constraint after the migration:
-- ALTER TABLE investments ALTER COLUMN institution DROP DEFAULT;
