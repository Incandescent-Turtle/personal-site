import type { D1Database } from '@cloudflare/workers-types';
import { guestbookOpen } from '../../site-settings.json';
import type { DiscordEnv } from '../lib/discord-messages';
import { MAX_MESSAGE, MAX_NAME, type Spam, getApprovedEntries } from '../lib/entries';
import { type AssetsEnv, formError } from '../lib/form-error';
import { readLine } from '../lib/form';
import { MAX_PER_IP, forgetOldIps, hashIp } from '../lib/rate-limit';
import { sendUnsentEntries, sendUnsentSpam } from '../lib/unsent';

interface Context {
	request: Request;
	env: DiscordEnv & AssetsEnv & { DB: D1Database; IP_SALT: string };
	waitUntil: (promise: Promise<unknown>) => void;
}

const MAX_SPAM_FIELD = 1000;

// Approved entries, fetched when the site builds (public endpoint).
// Works while the guestbook is closed too (needs to)
export async function onRequestGet({ env }: Pick<Context, 'env'>): Promise<Response> {
	const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
	return Response.json(await getApprovedEntries(env.DB), { headers });
}

// Form submissions, saved as pending until approved
export async function onRequestPost({ request, env, waitUntil }: Context): Promise<Response> {
	if (!guestbookOpen) return formError(request, env, 'The guestbook is closed right now.', 403);

	const form = await request.formData().catch(() => null);
	if (!form) return formError(request, env, 'Invalid form.', 400);

	const name = readLine(form, 'name');
	const message = readLine(form, 'message');
	const honeypot = readLine(form, 'topic');
	// Send user to a "thank you" page to explain the wait (works without client-side JS too)
	const thanks = new Response(null, { status: 303, headers: { Location: '/guestbook/thanks/' } });

	// Honeypot. Send thanks and save as spam
	if (honeypot) {
		await saveSpam(env.DB, { name, message, topic: honeypot });
		waitUntil(sendUnsentSpam(env));
		return thanks;
	}

	const problem = findProblem(name, message);
	if (problem) return formError(request, env, problem, 400);

	// Rate limiting
	const ipHash = await hashIp(request, env.IP_SALT);
	await forgetOldIps(env.DB, 'entries');
	const saved = await saveEntry(env.DB, name, message, ipHash);
	if (!saved) return formError(request, env, 'Too many entries. Please try again tomorrow.', 429);

	// If Discord is down, the entry stays unsent, and is tried again with the next one or by the /guestbook command
	waitUntil(sendUnsentEntries(env));
	return thanks;
}

// Returns what to tell the sender, or null if everything is fine
function findProblem(name: string, message: string): string | null {
	if (!name || name.length > MAX_NAME) return `Please write your name (up to ${MAX_NAME} characters).`;
	if (!message || message.length > MAX_MESSAGE) return `Please write a message (up to ${MAX_MESSAGE} characters).`;
	return null;
}

// Returns false if the IP is over the limit
async function saveEntry(db: D1Database, name: string, message: string, ipHash: string): Promise<boolean> {
	const id = await db.prepare(`
		INSERT INTO entries (name, message, ip_hash, sent)
		SELECT ?, ?, ?, 0
		WHERE (SELECT COUNT(*) FROM entries WHERE ip_hash = ?) < ?
		RETURNING id
	`)
		.bind(name, message, ipHash, ipHash, MAX_PER_IP)
		.first<number>('id');
	return id !== null;
}

async function saveSpam(db: D1Database, spam: Spam): Promise<void> {
	const fields = [spam.name, spam.message, spam.topic].map((value) => value.slice(0, MAX_SPAM_FIELD));
	await db.prepare('INSERT INTO spam (name, message, topic, sent) VALUES (?, ?, ?, 0)')
		.bind(...fields)
		.run();
}
