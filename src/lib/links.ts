import { existsSync } from 'node:fs';
import { getEntry } from 'astro:content';

const nonSlugPages = new Set(
	Object.keys(import.meta.glob('../pages/**/*.{astro,js,ts}', { query: '?raw' }))
		.filter((file) => !file.includes('['))
		.map((file) => file.replace('../pages/', '').replace(/(^|\/)index\.astro$|\.(astro|js|ts)$/, '')),
);

//  Path without outter slashes:"projects/helios"
export function getInternalPath(href: string, currentPath: string): string | undefined {
	const base = new URL(currentPath, import.meta.env.SITE);
	if (!URL.canParse(href, base)) return undefined;
	const url = new URL(href, base);
	return url.host === base.host ? decodeURI(url.pathname).replace(/^\/|\/$/g, '') : undefined;
}

// Fails the build when a link goes to a page or file that isn't on the site
export async function assertPathExists(path: string, source: string): Promise<void> {
	if (nonSlugPages.has(path) || existsSync(`public/${path}`)) return;

	// Matching for slug pages for collections
	const [, collection, id] = path.match(/^(blog|projects|research)\/(.+)$/) ?? [];
	const entry = id && (await getEntry(collection as 'blog' | 'projects' | 'research', id));
	if (entry && !(import.meta.env.PROD && entry.data.hidden)) return;

	throw new Error(`${source} links to /${path}, which does not exist or is hidden`);
}
