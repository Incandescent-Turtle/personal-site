//  Path without outter slashes:"projects/helios"
export function getInternalPath(href: string, currentPath: string): string | undefined {
	const base = new URL(currentPath, import.meta.env.SITE);
	if (!URL.canParse(href, base)) return undefined;
	const url = new URL(href, base);
	return url.host === base.host ? decodeURI(url.pathname).replace(/^\/|\/$/g, '') : undefined;
}
