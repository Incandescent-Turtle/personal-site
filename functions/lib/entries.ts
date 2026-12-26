import type { D1Database } from '@cloudflare/workers-types';

// Also used by the form on /guestbook
export const MAX_NAME = 50;
export const MAX_MESSAGE = 100;

export const STATUS = {
	pending: 'pending',
	approved: 'approved',
	rejected: 'rejected',
} as const;
export type Status = (typeof STATUS)[keyof typeof STATUS];

export interface Spam {
	name: string;
	message: string;
	topic: string;
}

export interface Entry {
	id: number;
	name: string;
	message: string;
}

export interface ApprovedEntry extends Entry {
	// Unix seconds
	createdAt: number;
}

// Newest first
export async function getApprovedEntries(db: D1Database): Promise<ApprovedEntry[]> {
	const { results } = await db.prepare(
		`SELECT id, name, message, created_at AS createdAt
		FROM entries WHERE status = ? ORDER BY created_at DESC, id DESC`,
	).bind(STATUS.approved).all<ApprovedEntry>();
	return results;
}
