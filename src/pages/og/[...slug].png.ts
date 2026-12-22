// Builds the link preview image for each page in getOgPages()
import type { APIRoute } from 'astro';
import { createOgImage } from '../../lib/og-image';
import { getOgPages, type OgPage } from '../../lib/og-pages';

export async function getStaticPaths() {
	return [...(await getOgPages())].map(([slug, page]) => ({ params: { slug }, props: page }));
}

export const GET: APIRoute<OgPage> = async ({ props }) => {
	const image = await createOgImage(props);
	return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/png' } });
};
