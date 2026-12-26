import type { ApprovedEntry } from '../../functions/lib/entries';

const REQUEST_TIMEOUT_MS = 10_000;

// Approved entries, newest first
export async function getGuestbookEntries(): Promise<ApprovedEntry[]> {
	try {
		return await fetchEntries(import.meta.env.GUESTBOOK_URL);
	} catch (error) {
		// On Cloudflare, fail the build so the old site stays up, instead of replacing it with an empty guestbook
		if (process.env.CF_PAGES) throw error;
		console.warn(`Showing an empty guestbook. ${error}`);
		return [];
	}
}

async function fetchEntries(url: string | undefined): Promise<ApprovedEntry[]> {
	if (!url) throw new Error('GUESTBOOK_URL is not set');
	const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
	if (!response.ok) throw new Error(`${url} returned ${response.status}`);
	return response.json();
}
