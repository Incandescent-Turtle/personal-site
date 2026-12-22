import { type CollectionEntry, getCollection, getEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';

export type ContentCollection = 'blog' | 'projects' | 'research';
export type BlogEntry = CollectionEntry<'blog'>;
export type ProjectEntry = CollectionEntry<'projects'>;
export type ResearchEntry = CollectionEntry<'research'>;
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

export async function resolveBlogReferences(blog: BlogEntry): Promise<{
	projects: ProjectEntry[];
	research: ResearchEntry[];
}> {
	const source = `blog/${blog.id}`;
	const projects: ProjectEntry[] = [];
	const research: ResearchEntry[] = [];

	for (const ref of blog.data.projects) {
		const entry = await getEntry(ref);
		if (!entry) continue;
		assertNotHidden(entry, source);
		projects.push(entry);
	}

	for (const ref of blog.data.research) {
		const entry = await getEntry(ref);
		if (!entry) continue;
		assertNotHidden(entry, source);
		research.push(entry);
	}

	return { projects, research };
}

export async function getBlogsForProject(projectId: string): Promise<BlogEntry[]> {
	const blogs = await getBlogs();
	return blogs.filter((blog) => blog.data.projects.some((ref) => ref.id === projectId));
}

export async function getBlogsForResearch(researchId: string): Promise<BlogEntry[]> {
	const blogs = await getBlogs();
	return blogs.filter((blog) => blog.data.research.some((ref) => ref.id === researchId));
}

export async function getRelatedResearchForProject(
	project: ProjectEntry,
): Promise<ResearchEntry[]> {
	const source = `projects/${project.id}`;
	const byId = new Map<string, ResearchEntry>();

	for (const ref of project.data.research) {
		const entry = await getEntry(ref);
		if (!entry) continue;
		assertNotHidden(entry, source);
		byId.set(entry.id, entry);
	}

	for (const item of await getResearch()) {
		if (item.data.projects.some((ref) => ref.id === project.id)) {
			byId.set(item.id, item);
		}
	}

	return [...byId.values()];
}

export async function getRelatedProjectsForResearch(
	researchItem: ResearchEntry,
): Promise<ProjectEntry[]> {
	const source = `research/${researchItem.id}`;
	const byId = new Map<string, ProjectEntry>();

	for (const ref of researchItem.data.projects) {
		const entry = await getEntry(ref);
		if (!entry) continue;
		assertNotHidden(entry, source);
		byId.set(entry.id, entry);
	}

	for (const project of await getProjects()) {
		if (project.data.research.some((ref) => ref.id === researchItem.id)) {
			byId.set(project.id, project);
		}
	}

	return [...byId.values()];
}

function sortNewestFirst(items: ActivityItem[]): ActivityItem[] {
	return [...items].sort((a, b) => b.date.valueOf() - a.date.valueOf());
}

export async function getCurrentData(): Promise<{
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

		const target = 'project' in item ? await getEntry(item.project) : await getEntry(item.research);
		if (!target) continue;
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
