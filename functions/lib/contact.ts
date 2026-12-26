import type { D1Database } from '@cloudflare/workers-types';
import { type DiscordEnv, postContactMessage } from './discord-messages';

// Longest each field can be. Also used by the form on /contact
export const MAX_LENGTH = {
	name: 100,
	email: 254,
	topic: 100,
	affiliation: 100,
	message: 2000,
} satisfies Record<keyof ContactMessage, number>;

export interface ContactMessage {
	name: string;
	email: string;
	message: string;
	// Empty if they weren't filled in
	topic: string;
	affiliation: string;
}

export interface SavedContactMessage extends ContactMessage {
	id: number;
	// Unix seconds
	createdAt: number;
}

// Cloudflare stops background work after 30 seconds, and a slow Discord can take 10 per message
const MAX_SENT_AT_ONCE = 3;

// Posts messages that aren't on Discord yet
export async function sendUnsentMessages(env: DiscordEnv & { DB: D1Database }): Promise<number> {
	const { results } = await env.DB.prepare(
		`SELECT id, name, email, message, topic, affiliation, created_at AS createdAt
		FROM contact_messages WHERE sent = 0 ORDER BY id DESC LIMIT ?`,
	).bind(MAX_SENT_AT_ONCE).all<SavedContactMessage>();

	let sent = 0;
	for (const message of results) {
		try {
			await postContactMessage(env, message);
			await env.DB.prepare('UPDATE contact_messages SET sent = 1 WHERE id = ?').bind(message.id).run();
			sent++;
		} catch (error) {
			console.error(`Contact message ${message.id} not sent to Discord`, error);
		}
	}
	return sent;
}
