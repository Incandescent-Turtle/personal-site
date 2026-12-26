import type { D1Database } from '@cloudflare/workers-types';
import type { DiscordEnv } from './discord-messages';
import { STATUS, type Status } from './entries';
import { sendUnsentEntries, sendUnsentMessages, sendUnsentSpam } from './unsent';

type Env = DiscordEnv & { DB: D1Database };

// /guestbook and /contact post what Discord missed. Returns the reply, with counts
export async function runCommand(env: Env, name: string): Promise<string> {
	return name === 'contact' ? resendContactMessages(env) : resendGuestbook(env);
}

async function resendContactMessages(env: Env): Promise<string> {
	const justSent = await sendUnsentMessages(env);
	return getContactCounts(env.DB, justSent);
}

async function resendGuestbook(env: Env): Promise<string> {
	const [entries, spam] = await Promise.all([sendUnsentEntries(env), sendUnsentSpam(env)]);
	return getGuestbookCounts(env.DB, entries + spam);
}

async function getGuestbookCounts(db: D1Database, justSent: number): Promise<string> {
	const { results } = await db.prepare('SELECT status, COUNT(*) AS count FROM entries GROUP BY status')
		.all<{ status: Status; count: number }>();
	const count = (status: Status) => results.find((row) => row.status === status)?.count ?? 0;
	const spamCount = await db.prepare('SELECT COUNT(*) AS count FROM spam').first<number>('count');
	const unsentCount = await db.prepare(
		'SELECT (SELECT COUNT(*) FROM entries WHERE sent = 0) + (SELECT COUNT(*) FROM spam WHERE sent = 0) AS count',
	).first<number>('count');
	return [
		`Pending: ${count(STATUS.pending)}`,
		`Approved: ${count(STATUS.approved)}`,
		`Rejected: ${count(STATUS.rejected)}`,
		`Spam: ${spamCount} (caught by honeypot)`,
		`Missed, sent just now: ${justSent}`,
		`Still unsent: ${unsentCount}`,
	].join('\n');
}

async function getContactCounts(db: D1Database, justSent: number): Promise<string> {
	const counts = await db.prepare(
		'SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE sent = 0) AS unsent FROM contact_messages',
	).first<{ total: number; unsent: number }>();
	return [
		`Messages: ${counts?.total}`,
		`Missed, sent just now: ${justSent}`,
		`Still unsent: ${counts?.unsent}`,
	].join('\n');
}
