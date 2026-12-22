import { globSync, readFileSync } from 'node:fs';

const NOINDEX_TAG = '<meta name="robots" content="noindex">';

// Finds no-index pages by searching the built HTML in dist/, so the site has to be built first
export function getNoindexPages() {
	return globSync('dist/**/*.html')
		.filter((file) => readFileSync(file, 'utf8').includes(NOINDEX_TAG))
		.map((file) => file.replace(/^dist/, ''));
}
