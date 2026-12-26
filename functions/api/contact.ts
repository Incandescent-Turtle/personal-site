import type { D1Database } from '@cloudflare/workers-types';
import { type ContactMessage, MAX_LENGTH, sendUnsentMessages } from '../lib/contact';
import { type DiscordEnv, postContactSpam } from '../lib/discord-messages';
import { MAX_PER_IP, forgetOldIps, hashIp } from '../lib/rate-limit';

interface Context {
	request: Request;
	env: DiscordEnv & { DB: D1Database; IP_SALT: string };
	waitUntil: (promise: Promise<unknown>) => void;
}

// Contact form submissions, saved and sent to Discord
export async function onRequestPost({ request, env, waitUntil }: Context): Promise<Response> {
	const form = await request.formData().catch(() => null);
	if (!form) return new Response('Invalid form.', { status: 400 });

	const contact = readContactMessage(form);
	const honeypot = readLine(form, 'reason');
	const thanks = new Response(null, { status: 303, headers: { Location: '/contact/thanks/' } });

	// Honeypot. Only logged in Discord
	if (honeypot) {
		await postContactSpam(env, contact, honeypot).catch((error) => console.error('Spam not sent to Discord', error));
		return thanks;
	}

	const problem = findProblem(contact);
	if (problem) return new Response(problem, { status: 400 });

	const ipHash = await hashIp(request, env.IP_SALT);
	await forgetOldIps(env.DB, 'contact_messages');
	const saved = await saveMessage(env.DB, contact, ipHash);
	if (!saved) return new Response('Too many messages. Please try again tomorrow.', { status: 429 });

	// If Discord is down, the message stays unsent, and is tried again with the next one or by the /contact command
	waitUntil(sendUnsentMessages(env));
	return thanks;
}

function readContactMessage(form: FormData): ContactMessage {
	return {
		name: readLine(form, 'name'),
		email: readLine(form, 'email'),
		topic: readLine(form, 'topic'),
		affiliation: readLine(form, 'affiliation'),
		message: readParagraphs(form, 'message'),
	};
}

// Trims, and collapses whitespace into single spaces
function readLine(form: FormData, field: string): string {
	return String(form.get(field) ?? '').replace(/\s+/g, ' ').trim();
}

// Trims, but keeps line breaks. Browsers send them as \r\n, but count them as one character
function readParagraphs(form: FormData, field: string): string {
	return String(form.get(field) ?? '').replace(/\r\n?/g, '\n').trim();
}

// Returns what to tell the sender, or null if everything is fine
function findProblem(contact: ContactMessage): string | null {
	if (!contact.name || !contact.email || !contact.message) return 'Please fill in your name, email and message.';
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) return 'Please check your email address.';
	for (const [field, max] of Object.entries(MAX_LENGTH)) {
		if (contact[field as keyof ContactMessage].length > max) return `The ${field} can be up to ${max} characters.`;
	}
	return null;
}

// Returns false if the IP is over the limit
async function saveMessage(db: D1Database, contact: ContactMessage, ipHash: string): Promise<boolean> {
	const { name, email, message, topic, affiliation } = contact;
	const id = await db.prepare(`
		INSERT INTO contact_messages (name, email, message, topic, affiliation, ip_hash)
		SELECT ?, ?, ?, ?, ?, ?
		WHERE (SELECT COUNT(*) FROM contact_messages WHERE ip_hash = ?) < ?
		RETURNING id
	`)
		.bind(name, email, message, topic, affiliation, ipHash, ipHash, MAX_PER_IP)
		.first<number>('id');
	return id !== null;
}
