CREATE TABLE entries (
	id INTEGER PRIMARY KEY,
	name TEXT NOT NULL,
	message TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
	created_at INTEGER NOT NULL DEFAULT (unixepoch()),
	-- Only for rate limiting, cleared after IP_WINDOW_HOURS
	ip_hash TEXT
);

-- Submissions caught by the honeypot, kept to see what bots send
CREATE TABLE spam (
	id INTEGER PRIMARY KEY,
	name TEXT NOT NULL,
	message TEXT NOT NULL,
	-- What was typed in the honeypot field
	topic TEXT NOT NULL,
	created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
