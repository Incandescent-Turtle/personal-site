-- Submissions caught by the honeypot, kept to see what bots send
CREATE TABLE spam (
	id INTEGER PRIMARY KEY,
	name TEXT NOT NULL,
	message TEXT NOT NULL,
	topic TEXT NOT NULL,
	created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
