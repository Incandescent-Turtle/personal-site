// Build-time helpers for extracting filter information from entries

type FilterValue = string | readonly string[] | undefined;
export type FilterMap = Record<string, FilterValue>;

export interface FilterSpec {
	key: string;
	// Display label, ":" is appended automatically
	label: string;
	// Optional formatter for button text
	format?: (value: string) => string;
	// Optional custom sort order
	order?: readonly string[];
	// Allow selecting multiple buttons in this group (matches entries with ALL selected values)
	multiple?: boolean;
}

export const TAG_FILTER: FilterSpec = {
	key: 'tag',
	label: 'Tags',
	format: (tag) => `#${tag}`,
	multiple: true,
};

interface FilterOptionGroup {
	key: string;
	label: string;
	multiple: boolean;
	options: { label: string; value: string }[];
}

// Any list entry (blog post, project, research entry) that exposes filter values
interface FilterableEntry {
	filters?: FilterMap;
}

// Normalizes a filter value into a trimmed, non-empty string array
function normalizeFilterValues(value: FilterValue): string[] {
	if (!value) return [];
	const list = typeof value === 'string' ? [value] : value;
	return list.map((v) => v.trim()).filter(Boolean);
}

export function entryFiltersToJson(entry: FilterableEntry): string {
	const normalized: Record<string, string[]> = {};
	for (const [key, value] of Object.entries(entry.filters ?? {})) {
		const values = [...new Set(normalizeFilterValues(value).map((v) => v.toLowerCase()))];
		if (values.length > 0) normalized[key] = values;
	}
	return JSON.stringify(normalized);
}

// Builds button data for each filter group
export function getFilterOptionGroups(
	entries: readonly FilterableEntry[],
	specs: readonly FilterSpec[],
): FilterOptionGroup[] {
	return specs
		.map((spec) => {
			const uniqueValues = new Map<string, string>();
			for (const entry of entries) {
				for (const value of normalizeFilterValues(entry.filters?.[spec.key])) {
					const lower = value.toLowerCase();
					if (!uniqueValues.has(lower)) uniqueValues.set(lower, value);
				}
			}

			// Sort by `spec.order` first when provided, then alphabetically.
			const orderIndex = spec.order
				? new Map(spec.order.map((val, idx) => [val.toLowerCase(), idx]))
				: null;

			const sortedValues = [...uniqueValues.values()].sort((a, b) => {
				const aIdx = orderIndex?.get(a.toLowerCase());
				const bIdx = orderIndex?.get(b.toLowerCase());
				if (aIdx !== undefined && bIdx !== undefined) return aIdx - bIdx;
				if (aIdx !== undefined) return -1;
				if (bIdx !== undefined) return 1;
				return a.localeCompare(b, 'en');
			});

			return {
				key: spec.key,
				label: spec.label,
				multiple: Boolean(spec.multiple),
				options: sortedValues.map((value) => ({
					label: spec.format ? spec.format(value) : value,
					value: value.toLowerCase(),
				})),
			};
		})
		.filter((group) => group.options.length > 0);
}
