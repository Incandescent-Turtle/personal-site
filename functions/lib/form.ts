// Trims, and collapses whitespace into single spaces
export function readLine(form: FormData, field: string): string {
	return String(form.get(field) ?? '').replace(/\s+/g, ' ').trim();
}
