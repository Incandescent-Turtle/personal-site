-- 0 until posted on Discord. The default is 1 so rows from before this column aren't posted again
ALTER TABLE entries ADD COLUMN sent INTEGER NOT NULL DEFAULT 1;
ALTER TABLE spam ADD COLUMN sent INTEGER NOT NULL DEFAULT 1;
