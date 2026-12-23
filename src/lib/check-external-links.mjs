// Login needed, bots blocked, etc
const REFUSED_BUT_OK_STATUSES = [401, 403, 429, 999];

// Returns what is wrong with a link, or undefined if it works
async function getProblem(url, retries = 1) {
	let problem;
	try {
		const response = await fetch(url, {
			headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link-checker)' },
			signal: AbortSignal.timeout(8000),
		});
		await response.body?.cancel();
		if (response.ok || REFUSED_BUT_OK_STATUSES.includes(response.status)) return undefined;
		problem = `status ${response.status}`;
	} catch (error) {
		problem = error.cause?.code ?? error.message;
	}
	return retries > 0 ? getProblem(url, retries - 1) : problem;
}

// Map of external url -> page we mention it on
// Filled it by <Link> automatically during build
/** @type {Map<string, string>} */
export const externalLinks = (globalThis.externalLinks ??= new Map());

// Warns about dead links to other sites after a build
export const externalLinkCheck = {
	name: 'external-link-check',
	hooks: {
		/** @param {import('astro').HookParameters<'astro:build:done'>} options */
		'astro:build:done': async ({ logger }) => {
			const checkLink = async ([url, page]) => {
				const problem = await getProblem(url);
				if (!problem) return;
				const message = `Dead link on ${page}: ${url} (${problem})`;
				logger.warn(message);
				// Also shows it on the run's summary page in GitHub Actions
				if (process.env.GITHUB_ACTIONS) console.log(`::warning::${message}`);
			};
			await Promise.all([...externalLinks].map(checkLink));

			logger.info(`Checked ${externalLinks.size} external links`);
		},
	},
};
