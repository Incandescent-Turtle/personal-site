// @ts-check

import { globSync } from 'node:fs';
import { basename } from 'node:path';
import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import { externalLinkCheck } from './src/lib/check-external-links.mjs';
import { getNoindexPages } from './src/lib/noindex.mjs';

// Adds each page in src/dev at /dev/<file name>, and index.astro at /dev, in `npm run dev` only
const devPages = {
	name: 'dev-pages',
	hooks: {
		/** @param {import('astro').HookParameters<'astro:config:setup'>} options */
		'astro:config:setup': ({ command, injectRoute }) => {
			if (command !== 'dev') return;
			for (const file of globSync('src/dev/*.astro')) {
				const name = basename(file, '.astro');
				injectRoute({ pattern: name === 'index' ? '/dev' : `/dev/${name}`, entrypoint: `./${file}` });
			}
		},
	},
};

// https://astro.build/config
export default defineConfig({
	site: 'https://rorymax.ca',
	integrations: [
		mdx(),
		devPages,
		externalLinkCheck,
		sitemap({
			// leave out unlisted pages
			filter: (page) => !getNoindexPages().includes(`${decodeURI(new URL(page).pathname)}index.html`),
		}),
	],
	vite: {
		server: { proxy: { '/api': 'http://localhost:8788' } },
	},
	markdown: {
		processor: unified({
			remarkPlugins: [remarkMath],
			rehypePlugins: [rehypeKatex],
		}),
		shikiConfig: {
			themes: { light: 'github-light-default', dark: 'github-dark-default' },
			defaultColor: 'light-dark()',
		},
	},
});
