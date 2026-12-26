import type { D1Database } from '@cloudflare/workers-types';
import { getPlatformProxy } from 'wrangler';
import { type ApprovedEntry, getApprovedEntries } from '../../functions/lib/entries';

// Approved entries, newest first
export async function getGuestbookEntries(): Promise<ApprovedEntry[]> {
	// TODO: fetch from /api/guestbook in production builds
	return getLocalEntries();
}

async function getLocalEntries(): Promise<ApprovedEntry[]> {
	const { env, dispose } = await getPlatformProxy<{ DB: D1Database }>();
	try {
		return await getApprovedEntries(env.DB);
	} catch (error) {
		if (!String(error).includes('no such table')) throw error;
		console.warn('No local guestbook database, so the guestbook is empty. Run `npm run db:local` to set it up');
		return [];
	} finally {
		await dispose();
	}
}
