import type { D1Database } from '@cloudflare/workers-types';
import { guestbookOpen } from '../../site-settings.json';
import { type DiscordEnv, postEntry, postSpam } from '../lib/discord-messages';
import { type Entry, MAX_MESSAGE, MAX_NAME, STATUS, type Spam, getApprovedEntries } from '../lib/entries';

interface Context {
	request: Request;
	env: DiscordEnv & { DB: D1Database; IP_SALT: string };
}

const MAX_SPAM_FIELD = 1000;
// Each IP can submit MAX_PER_IP entries every IP_WINDOW_HOURS
const MAX_PER_IP = 3;
const IP_WINDOW_HOURS = 24;

// Approved entries, fetched when the site builds (public endpoint).
// Works while the guestbook is closed too (needs to)
export async function onRequestGet({ env }: Pick<Context, 'env'>): Promise<Response> {
	const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
	return Response.json(await getApprovedEntries(env.DB), { headers });
}

// Form submissions, saved as pending until approved
export async function onRequestPost({ request, env }: Context): Promise<Response> {
	if (!guestbookOpen) return new Response('The guestbook is closed right now.', { status: 403 });

	const form = await request.formData().catch(() => null);
	if (!form) return new Response('Invalid form.', { status: 400 });

	// Trimming and collapsing whitespace
	const field = (key: string) => String(form.get(key) ?? '').replace(/\s+/g, ' ').trim();
	// Send user to a "thank you" page to explain the wait (works without client-side JS too)
	const thanks = new Response(null, { status: 303, headers: { Location: '/guestbook/thanks/' } });

	const name = field('name');
	const message = field('message');
	const topic = field('topic');

	// Honeypot. Send thanks and save as spam
	if (topic) {
		const spam = { name, message, topic };
		await saveSpam(env.DB, spam);
		await postSpam(env, spam).catch((error) => console.error('Spam not sent to Discord', error));
		return thanks;
	}

	if (!name || name.length > MAX_NAME) {
		return new Response(`Name must be 1 to ${MAX_NAME} characters.`, { status: 400 });
	}
	if (!message || message.length > MAX_MESSAGE) {
		return new Response(`Message must be 1 to ${MAX_MESSAGE} characters.`, { status: 400 });
	}

	const ipHash = await hashIp(request.headers.get('CF-Connecting-IP') ?? '', env.IP_SALT);

	// Rate limiting
	await forgetOldIps(env.DB);
	if ((await countFromIp(env.DB, ipHash)) >= MAX_PER_IP) {
		return new Response('Too many messages. Please try again later.', { status: 429 });
	}

	const entry = await saveEntry(env.DB, name, message, ipHash);
	await postEntry(env, entry, STATUS.pending).catch((error) => console.error(`Entry ${entry.id} not sent to Discord`, error));
	return thanks;
}

async function saveEntry(db: D1Database, name: string, message: string, ipHash: string): Promise<Entry> {
	const row = await db.prepare('INSERT INTO entries (name, message, ip_hash) VALUES (?, ?, ?) RETURNING id')
		.bind(name, message, ipHash)
		.first<{ id: number }>();
	return { id: row!.id, name, message };
}

async function saveSpam(db: D1Database, spam: Spam): Promise<void> {
	const fields = [spam.name, spam.message, spam.topic].map((value) => value.slice(0, MAX_SPAM_FIELD));
	await db.prepare('INSERT INTO spam (name, message, topic) VALUES (?, ?, ?)')
		.bind(...fields)
		.run();
}

// Forget IPs after IP_WINDOW_HOURS (only tracking IPs for that long)
async function forgetOldIps(db: D1Database): Promise<void> {
	await db.prepare(
		'UPDATE entries SET ip_hash = NULL WHERE ip_hash IS NOT NULL AND created_at < unixepoch() - ?',
	).bind(IP_WINDOW_HOURS * 3600).run();
}

async function countFromIp(db: D1Database, ipHash: string): Promise<number> {
	const count = await db.prepare('SELECT COUNT(*) AS count FROM entries WHERE ip_hash = ?')
		.bind(ipHash)
		.first<number>('count');
	return count ?? 0;
}

async function hashIp(ip: string, salt: string): Promise<string> {
	if (!salt) throw new Error('IP_SALT is not set');
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ip));
	return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
