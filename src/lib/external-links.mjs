// Makes external links in markdown open in a new tab
export function rehypeExternalLinks() {
	return function visit(node) {
		if (node.tagName === 'a' && /^https?:\/\//.test(node.properties.href ?? '')) {
			node.properties.target = '_blank';
			node.properties.rel = ['noopener', 'noreferrer'];
		}
		node.children?.forEach(visit);
	};
}
