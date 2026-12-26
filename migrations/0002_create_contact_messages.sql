-- Copies of contact form messages. They are read in Discord, and no endpoint returns them
CREATE TABLE contact_messages (
	id INTEGER PRIMARY KEY,
	name TEXT NOT NULL,
	email TEXT NOT NULL,
	message TEXT NOT NULL,
	-- Optional fields, empty if they weren't filled in
	topic TEXT NOT NULL,
	affiliation TEXT NOT NULL,
	created_at INTEGER NOT NULL DEFAULT (unixepoch()),
	-- 1 once it has been posted on Discord
	sent INTEGER NOT NULL DEFAULT 0,
	-- Only for rate limiting, cleared after IP_WINDOW_HOURS
	ip_hash TEXT
);
