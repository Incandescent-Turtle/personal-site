// Builds the home page's link preview image
import type { APIRoute } from 'astro';
import { AUTHOR, TAGLINE } from '../consts';
import { createOgImage } from '../lib/og-image';

export const GET: APIRoute = async () => {
	const image = await createOgImage({ title: AUTHOR, subtitle: TAGLINE });
	return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/png' } });
};
