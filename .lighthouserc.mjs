import { getNoindexPages } from './src/lib/noindex.mjs';

export default {
	ci: {
		collect: {
			staticDistDir: './dist',
			staticDirFileDiscoveryDepth: 3,
			maxAutodiscoverUrls: 25,
			autodiscoverUrlBlocklist: getNoindexPages(),
			numberOfRuns: 1,
			settings: {
				chromeFlags: '--no-sandbox --disable-gpu',
			},
		},
		assert: {
			assertions: {
				'categories:performance': ['error', { minScore: 0.95 }],
				'categories:accessibility': ['error', { minScore: 1 }],
				'categories:best-practices': ['error', { minScore: 1 }],
				'categories:seo': ['error', { minScore: 1 }],
			},
		},
	},
};
