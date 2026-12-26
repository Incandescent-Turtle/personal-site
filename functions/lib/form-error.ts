export const DEFAULT_PROBLEM = 'Something went wrong. Please try again later.';

export interface AssetsEnv {
	ASSETS: { fetch: (url: URL) => Promise<Response> };
}

// Explains why a form wasn't sent. The form's JS gets plain text to show on the page, and browsers without JS get src/pages/form-error.astro with the problem filled in
export async function formError(request: Request, env: AssetsEnv, problem: string, status: number): Promise<Response> {
	const plainText = new Response(problem, { status });
	if (!request.headers.get('Accept')?.includes('text/html')) return plainText;

	const page = await env.ASSETS.fetch(new URL('/form-error/', request.url));

	if (!page.ok) return plainText;
	const html = (await page.text()).replace(DEFAULT_PROBLEM, problem);
	return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
