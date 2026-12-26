import type { D1Database } from '@cloudflare/workers-types';

// Each IP can submit each form MAX_PER_IP times every IP_WINDOW_HOURS
export const MAX_PER_IP = 3;
const IP_WINDOW_HOURS = 24;

// Runs on each submission, and forgets IPs older than IP_WINDOW_HOURS
export async function forgetOldIps(db: D1Database, table: 'entries' | 'contact_messages'): Promise<void> {
	await db.prepare(
		`UPDATE ${table} SET ip_hash = NULL WHERE ip_hash IS NOT NULL AND created_at < unixepoch() - ?`,
	).bind(IP_WINDOW_HOURS * 3600).run();
}

export async function hashIp(request: Request, salt: string): Promise<string> {
	if (!salt) throw new Error('IP_SALT is not set');
	const ip = request.headers.get('CF-Connecting-IP') ?? '';
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ip));
	return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
