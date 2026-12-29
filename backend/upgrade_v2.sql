-- Upgrades a version 1 database. Existing users and documents are kept.
-- A new database doesn't need this: schema.sql already has these columns.
ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS department TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS department TEXT;
