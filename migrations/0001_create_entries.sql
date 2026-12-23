CREATE TABLE entries (
	id INTEGER PRIMARY KEY,
	name TEXT NOT NULL,
	message TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved')),
	created_at INTEGER NOT NULL DEFAULT (unixepoch()),
	-- Only for rate limiting, cleared after a day
	ip_hash TEXT
);
