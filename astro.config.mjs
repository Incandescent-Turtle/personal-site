// @ts-check

import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import { rehypeExternalLinks } from './src/lib/external-links.mjs';
import { getNoindexPages } from './src/lib/noindex.mjs';

// https://astro.build/config
export default defineConfig({
	site: 'https://rorymax.ca',
	integrations: [
		mdx(),
		sitemap({
			// leave out unlisted pages
			filter: (page) => !getNoindexPages().includes(`${decodeURI(new URL(page).pathname)}index.html`),
		}),
	],
	markdown: {
		processor: unified({
			remarkPlugins: [remarkMath],
			rehypePlugins: [rehypeKatex, rehypeExternalLinks],
		}),
		shikiConfig: {
			themes: { light: 'github-light-default', dark: 'github-dark-default' },
			defaultColor: 'light-dark()',
		},
	},
});
