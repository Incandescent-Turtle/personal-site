// Trims, and collapses whitespace into single spaces
export function readLine(form: FormData, field: string): string {
	return String(form.get(field) ?? '').replace(/\s+/g, ' ').trim();
}

// Trims, but keeps line breaks. Browsers send them as \r\n, but count them as one character
export function readParagraphs(form: FormData, field: string): string {
	return String(form.get(field) ?? '').replace(/\r\n?/g, '\n').trim();
}
