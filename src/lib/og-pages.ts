import { getBlogs, getProjects, getResearch } from './content';

const LABELS = { blog: 'Blog post', projects: 'Project', research: 'Research' };

export type OgPage = { title: string; label?: string };

// Source code of every page, used to find the pages and their headings
const pageFiles = import.meta.glob<string>('../pages/**/*.astro', {
	query: '?raw',
	import: 'default',
	eager: true,
});

// Every page that gets its own link preview image
export async function getOgPages(): Promise<Map<string, OgPage>> {
	const pages = new Map<string, OgPage>();

	for (const [file, source] of Object.entries(pageFiles)) {
		const path = file.replace('../pages/', '').replace(/(\/?index)?\.astro$/, '');
		// The home page and 404 use /og-image.png, and [...slug] pages are cut out to be dealt with separately
		if (!path || path === '404' || path.includes('[')) continue;
		const heading = source.match(/<h1[^>]*>([^<{]+)<\/h1>/)?.[1].trim();
		pages.set(path, { title: heading || path });
	}

	const options = { includeUnlisted: true };
	const entries = [
		...(await getBlogs(options)),
		...(await getProjects(options)),
		...(await getResearch(options)),
	];
	for (const { collection, id, data } of entries) {
		pages.set(`${collection}/${id}`, { title: data.title, label: LABELS[collection] });
	}

	return pages;
}
