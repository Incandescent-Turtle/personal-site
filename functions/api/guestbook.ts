import type { D1Database } from '@cloudflare/workers-types';
import { guestbookOpen } from '../../site-settings.json';
import { type DiscordEnv, postEntry, postSpam } from '../lib/discord-messages';
import { type Entry, MAX_MESSAGE, MAX_NAME, STATUS, type Spam, getApprovedEntries } from '../lib/entries';
import { MAX_PER_IP, forgetOldIps, hashIp } from '../lib/rate-limit';

interface Context {
	request: Request;
	env: DiscordEnv & { DB: D1Database; IP_SALT: string };
}

const MAX_SPAM_FIELD = 1000;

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

	const ipHash = await hashIp(request, env.IP_SALT);

	// Rate limiting
	await forgetOldIps(env.DB, 'entries');
	const entry = await saveEntry(env.DB, name, message, ipHash);
	if (!entry) return new Response('Too many messages. Please try again later.', { status: 429 });

	await postEntry(env, entry, STATUS.pending).catch((error) => console.error(`Entry ${entry.id} not sent to Discord`, error));
	return thanks;
}

// Returns null if the IP is over the limit
async function saveEntry(db: D1Database, name: string, message: string, ipHash: string): Promise<Entry | null> {
	return db.prepare(`
		INSERT INTO entries (name, message, ip_hash)
		SELECT ?, ?, ?
		WHERE (SELECT COUNT(*) FROM entries WHERE ip_hash = ?) < ?
		RETURNING id, name, message
	`)
		.bind(name, message, ipHash, ipHash, MAX_PER_IP)
		.first<Entry>();
}

async function saveSpam(db: D1Database, spam: Spam): Promise<void> {
	const fields = [spam.name, spam.message, spam.topic].map((value) => value.slice(0, MAX_SPAM_FIELD));
	await db.prepare('INSERT INTO spam (name, message, topic) VALUES (?, ?, ?)')
		.bind(...fields)
		.run();
}
