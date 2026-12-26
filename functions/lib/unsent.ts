import type { D1Database } from '@cloudflare/workers-types';
import type { SavedContactMessage } from './contact';
import { type DiscordEnv, postContactMessage, postEntry, postSpam } from './discord-messages';
import { type Entry, STATUS, type Spam } from './entries';

type Env = DiscordEnv & { DB: D1Database };
type Table = 'contact_messages' | 'entries' | 'spam';

// Cloudflare stops background work after 30 seconds, and a slow Discord can take 10 per message
const MAX_SENT_AT_ONCE = 3;

export function sendUnsentMessages(env: Env): Promise<number> {
	return sendUnsent<SavedContactMessage>(env.DB, 'contact_messages', (message) => postContactMessage(env, message));
}

// Always pending, because approving or rejecting is done from the Discord message
export function sendUnsentEntries(env: Env): Promise<number> {
	return sendUnsent<Entry>(env.DB, 'entries', (entry) => postEntry(env, entry, STATUS.pending));
}

export function sendUnsentSpam(env: Env): Promise<number> {
	return sendUnsent<Spam>(env.DB, 'spam', (spam) => postSpam(env, spam));
}

// Posts rows that aren't on Discord yet, newest first. Returns how many were posted
async function sendUnsent<Row>(db: D1Database, table: Table, post: (row: Row) => Promise<void>): Promise<number> {
	const { results } = await db.prepare(
		`SELECT *, created_at AS createdAt FROM ${table} WHERE sent = 0 ORDER BY id DESC LIMIT ?`,
	).bind(MAX_SENT_AT_ONCE).all<Row & { id: number }>();

	let sent = 0;
	for (const row of results) {
		try {
			await post(row);
			await db.prepare(`UPDATE ${table} SET sent = 1 WHERE id = ?`).bind(row.id).run();
			sent++;
		} catch (error) {
			console.error(`Row ${row.id} of ${table} not sent to Discord`, error);
		}
	}
	return sent;
}
