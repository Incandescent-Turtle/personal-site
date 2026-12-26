import { type SchemaContext, defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { PROJECT_STATUSES } from './consts';

const calendarDate = z
	.union([z.date(), z.iso.date('Dates must be written as YYYY-MM-DD')])
	.pipe(z.coerce.date());

// list of date-string pairs for updated blogs/projects/research
const updateEntry = z.object({
	date: calendarDate,
	note: z.string(),
});

// list of site-link pairs for external links
const externalLink = z.object({
	label: z.string(),
	url: z.string(),
});

// related pages listed by hand, on top of the ones found from links in the text
const relatedPages = {
	projects: z.array(reference('projects')).default([]),
	research: z.array(reference('research')).default([]),
	blogs: z.array(reference('blog')).default([]),
};

const blog = defineCollection({
	loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			description: z.string(),
			pubDate: calendarDate,
			updates: z.array(updateEntry).default([]),
			heroImage: image().optional(),
			tags: z.array(z.string()).default([]),
			pinned: z.boolean().default(false),
			unlisted: z.boolean().default(false),
			hidden: z.boolean().default(false),
			...relatedPages,
		}),
});

const projects = defineCollection({
	loader: glob({ base: './src/content/projects', pattern: '**/*.{md,mdx}' }),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			description: z.string(),
			status: z.enum(PROJECT_STATUSES),
			thumbnail: image().optional(),
			links: z.array(externalLink).default([]),
			startDate: calendarDate.optional(),
			tags: z.array(z.string()).default([]),
			updates: z.array(updateEntry).default([]),
			...relatedPages,
			unlisted: z.boolean().default(false),
			hidden: z.boolean().default(false),
		}),
});

const research = defineCollection({
	loader: glob({ base: './src/content/research', pattern: '**/*.{md,mdx}' }),
	schema: () =>
		z.object({
			title: z.string(),
			description: z.string(),
			startDate: calendarDate.optional(),
			tags: z.array(z.string()).default([]),
			updates: z.array(updateEntry).default([]),
			collaborators: z.array(z.string()).default([]),
			links: z.array(externalLink).default([]),
			...relatedPages,
			unlisted: z.boolean().default(false),
			hidden: z.boolean().default(false),
		}),
});

// dated list items, used for the changelog
const datedItem = z.object({
	date: calendarDate,
	text: z.string(),
	link: z.string().optional(),
});

const captionedPhoto = (image: SchemaContext['image']) => z.object({ image: image(), alt: z.string(), caption: z.string() });

// everything in src/content/site-data.yaml
const site = defineCollection({
	loader: glob({ base: './src/content', pattern: 'site-data.yaml' }),
	schema: ({ image }) =>
		z.object({
			homepage: z.object({
				portrait: captionedPhoto(image).optional(),
				highlights: z
					.array(
						z.object({
							title: z.string(),
							description: z.string(),
							link: z.string().optional(),
							current: z.boolean().default(false),
						}),
					)
					.default([]),
				photos: z.array(captionedPhoto(image)).default([]),
			}),
			changelog: z.array(datedItem).default([]),
		}),
});

export const collections = { blog, projects, research, site };
