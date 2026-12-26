-- Sample entries for the local database. Skips any that are already there
WITH samples (name, message, status, created_at) AS (
	VALUES
		('Sam', 'first!!', 'approved', unixepoch('2026-11-02 12:00')),
		('Priya', 'Found you through the Helios page, very cool', 'approved', unixepoch('2026-11-05 12:00')),
		('old roommate', 'hi!! nice website nerd', 'approved', unixepoch('2026-11-09 12:00')),
		('Jordan', 'the forest theme is so cozy', 'approved', unixepoch('2026-11-14 12:00')),
		('Mika', 'Tell me more about the conlangs please', 'approved', unixepoch('2026-11-20 12:00')),
		('Tante Exemple', 'Bonjour de la Nouvelle-Écosse !', 'approved', unixepoch('2026-11-27 12:00')),
		('Theo', 'signed :)', 'approved', unixepoch('2026-12-01 12:00')),
		('Wren', 'I turned the CSS off and it still works??', 'approved', unixepoch('2026-12-06 12:00')),
		('a fellow turtle', '🐢🐢🐢', 'approved', unixepoch('2026-12-11 12:00')),
		('Dr. Sample', 'Enjoyed your research page. Keep it up!', 'approved', unixepoch('2026-12-17 12:00')),
		('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', 'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW', 'approved', unixepoch('2026-12-20 12:00')),
		('Élodie <b>Exemple</b>', 'Accents & <i>HTML</i> should show up exactly as they were typed.', 'approved', unixepoch('2026-12-21 12:00')),
		('Sample Visitor', 'This is a sample entry, only here to show what the page looks like.', 'approved', unixepoch('2026-12-22 12:00')),
		('Pending Visitor', 'This is waiting for approval, so it should not be on the page.', 'pending', unixepoch('2026-12-23 12:00')),
		('Rejected Visitor', 'This was rejected, so it should not be on the page.', 'rejected', unixepoch('2026-12-24 12:00'))
)
INSERT INTO entries (name, message, status, created_at)
SELECT name, message, status, created_at FROM samples
WHERE NOT EXISTS (
	SELECT 1 FROM entries WHERE entries.name = samples.name AND entries.message = samples.message
);
