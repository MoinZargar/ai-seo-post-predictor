-- Form now takes the company's website instead of name + aliases. Safe to run twice.
ALTER TABLE tests ADD COLUMN IF NOT EXISTS company_url TEXT;
