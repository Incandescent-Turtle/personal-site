import { type CollectionEntry, getCollection, getEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { getInternalPath } from './links';

export type ContentCollection = 'blog' | 'projects' | 'research';
export type BlogEntry = CollectionEntry<'blog'>;
export type ProjectEntry = CollectionEntry<'projects'>;
export type ResearchEntry = CollectionEntry<'research'>;
type PageEntry = BlogEntry | ProjectEntry | ResearchEntry;
export type UpdateEntry = { date: Date; note: string };

export function blogToListEntry(blog: BlogEntry) {
	return {
		title: blog.data.title,
		href: `/blog/${blog.id}/`,
		date: blog.data.pubDate,
		description: blog.data.description,
		tags: blog.data.tags,
		filters: { tag: blog.data.tags },
	};
}

export interface CurrentWorkItem {
	title: string;
	description: string;
	url?: string;
	image?: ImageMetadata;
	kind: 'project' | 'research' | 'custom';
}

export interface ActivityItem {
	date: Date;
	text: string;
	link?: string;
}

type VisibilityEntry = {
	collection: string;
	id: string;
	data: { unlisted?: boolean; hidden?: boolean };
};
type QueryOptions = { includeUnlisted?: boolean };

function isHiddenInProd(entry: VisibilityEntry): boolean {
	return import.meta.env.PROD && Boolean(entry.data.hidden);
}

function isVisible(entry: VisibilityEntry, { includeUnlisted = false }: QueryOptions = {}): boolean {
	if (isHiddenInProd(entry)) return false;
	if (!includeUnlisted && entry.data.unlisted) return false;
	return true;
}

function assertNotHidden(target: VisibilityEntry, source: string): void {
	if (isHiddenInProd(target)) {
		throw new Error(
			`Cannot reference hidden entry "${target.collection}/${target.id}" from ${source}`,
		);
	}
}

export function getSortedUpdates(updates: UpdateEntry[]): UpdateEntry[] {
	return [...updates].sort((a, b) => b.date.valueOf() - a.date.valueOf());
}

export function getLatestUpdate(updates: UpdateEntry[]): UpdateEntry | undefined {
	return getSortedUpdates(updates)[0];
}

export async function getBlogs(options?: QueryOptions): Promise<BlogEntry[]> {
	const blogs = await getCollection('blog', (entry) => isVisible(entry, options));
	return blogs.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export async function getProjects(options?: QueryOptions): Promise<ProjectEntry[]> {
	const projects = await getCollection('projects', (entry) => isVisible(entry, options));
	return projects.sort((a, b) => {
		const aTime = a.data.startDate?.valueOf() ?? 0;
		const bTime = b.data.startDate?.valueOf() ?? 0;
		return bTime - aTime;
	});
}

export async function getResearch(options?: QueryOptions): Promise<ResearchEntry[]> {
	const items = await getCollection('research', (entry) => isVisible(entry, options));
	return items.sort((a, b) => {
		const aTime = a.data.startDate?.valueOf() ?? 0;
		const bTime = b.data.startDate?.valueOf() ?? 0;
		return bTime - aTime;
	});
}

// Unique label for a page matching URL path, like "projects/helios"
const pageKey = ({ collection, id }: { collection: string; id: string }) => `${collection}/${id}`;

// Pages listed by hand in the `projects`, `research`, and `blogs` frontmatter
function getManualReferences({ data }: PageEntry) {
	return [...data.projects, ...data.research, ...data.blogs];
}

// Pages on this site that the text links to, like "projects/helios"
function getLinkedPages(entry: PageEntry): Set<string> {
	// Ignore inside of code/comments/math, and images
	const text = (entry.body ?? '')
		.replace(/^[ \t]*(```|~~~)[\s\S]*?^[ \t]*\1/gm, '')
		.replace(/(`+)[^`][\s\S]*?\1|<!--[\s\S]*?-->|\{\/\*[\s\S]*?\*\/\}|\$\$[\s\S]*?\$\$|\$[^$\n]+\$/g, '')
		.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
	// [text](url), [label]: url, and href="url", but not [^1]: footnotes
	const links = text.matchAll(/(?:\]\(\s*<?|^ {0,3}\[(?!\^)[^\]]+\]:\s*<?|\bhref=["'])([^\s)>"']+)/gm);
	const pages = new Set<string>();

	for (const [, href] of links) {
		const path = getInternalPath(href, `/${pageKey(entry)}/`);
		if (path !== undefined) pages.add(path);
	}
	return pages;
}

// Everything connected to a page, by frontmatter or by a link in the text, in either direction
export async function getRelated(entry: PageEntry): Promise<{
	relatedProjects: ProjectEntry[];
	relatedResearch: ResearchEntry[];
	relatedBlogs: BlogEntry[];
}> {
	const key = pageKey(entry);
	const related = new Map<string, PageEntry>();

	// Pages this one lists in its frontmatter
	for (const ref of getManualReferences(entry)) {
		const target = await getEntry(ref);
		if (!target) throw new Error(`"${pageKey(ref)}" in the frontmatter of ${key} does not exist`);
		assertNotHidden(target, key);
		related.set(pageKey(target), target);
	}

	// Pages this page links to in body
	const linkedPages = getLinkedPages(entry);

	// Every listed page on the site, to check for a connection in either direction
	const allPages = [...(await getProjects()), ...(await getResearch()), ...(await getBlogs())];
	// Goes over all pages, and if there is relation in either direction, we add it
	for (const page of allPages) {
		if (
			linkedPages.has(pageKey(page)) || // entry links to page
			getLinkedPages(page).has(key) || // page links to entry
			getManualReferences(page).some((ref) => pageKey(ref) === key) // page lists entry in its frontmatter
		) {
			related.set(pageKey(page), page);
		}
	}
	// A page can't be related to itself!
	related.delete(key);

	const entries = [...related.values()];
	return {
		relatedProjects: entries.filter((item) => item.collection === 'projects'),
		relatedResearch: entries.filter((item) => item.collection === 'research'),
		relatedBlogs: entries.filter((item) => item.collection === 'blog'),
	};
}

function sortNewestFirst(items: ActivityItem[]): ActivityItem[] {
	return [...items].sort((a, b) => b.date.valueOf() - a.date.valueOf());
}

export async function getHomepageData(): Promise<{
	currentWork: CurrentWorkItem[];
	activity: ActivityItem[];
}> {
	const entry = await getEntry('site', 'site-data');
	if (!entry) {
		return { currentWork: [], activity: [] };
	}

	const currentWork: CurrentWorkItem[] = [];

	for (const item of entry.data.homepage.currentWork) {
		if ('title' in item) {
			currentWork.push({ ...item, kind: 'custom' });
			continue;
		}

		const ref = 'project' in item ? item.project : item.research;
		const target = await getEntry(ref);
		if (!target) throw new Error(`"${pageKey(ref)}" in src/content/site-data.yaml does not exist`);
		assertNotHidden(target, 'src/content/site-data.yaml');

		currentWork.push({
			title: target.data.title,
			description: target.data.description,
			url: `/${target.collection}/${target.id}/`,
			image: 'thumbnail' in target.data ? target.data.thumbnail : undefined,
			kind: target.collection === 'projects' ? 'project' : 'research',
		});
	}

	return { currentWork, activity: sortNewestFirst(entry.data.homepage.activity) };
}

export async function getChangelog(): Promise<ActivityItem[]> {
	const entry = await getEntry('site', 'site-data');
	return sortNewestFirst(entry?.data.changelog ?? []);
}
