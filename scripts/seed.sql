-- Sample entries for the local database. Does nothing if it already has entries
WITH samples (name, message, status, created_at) AS (
	VALUES
		('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', 'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW', 'approved', unixepoch('2026-12-20 12:00')),
		('Élodie <b>Exemple</b>', 'Accents & <i>HTML</i> should show up exactly as they were typed.', 'approved', unixepoch('2026-12-21 12:00')),
		('Sample Visitor', 'This is a sample entry, only here to show what the page looks like.', 'approved', unixepoch('2026-12-22 12:00')),
		('Pending Visitor', 'This is waiting for approval, so it should not be on the page.', 'pending', unixepoch('2026-12-23 12:00')),
		('Rejected Visitor', 'This was rejected, so it should not be on the page.', 'rejected', unixepoch('2026-12-24 12:00'))
)
INSERT INTO entries (name, message, status, created_at)
SELECT name, message, status, created_at FROM samples
WHERE NOT EXISTS (SELECT 1 FROM entries);
