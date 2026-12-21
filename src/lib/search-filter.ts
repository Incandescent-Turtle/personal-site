// Client-side search and URL-synced filter button controller for FilterableList.

interface DomEntry {
	el: HTMLLIElement;
	title: string;
	description: string;
	allText: string;
	filters: Record<string, string[]>;
}

// Lower value = higher search result priority.
const MATCH_PRIORITY = {
	title: 0,
	description: 1,
	metadata: 2,
	none: 3,
} as const;

type MatchPriority = (typeof MATCH_PRIORITY)[keyof typeof MATCH_PRIORITY];
type SortMode = 'relevance' | 'date';

// Splits a search string into lowercase words.
function getQueryWords(rawQuery: string): string[] {
	return rawQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

function getMatchPriority(entry: DomEntry, queryWords: string[]): MatchPriority {
	if (queryWords.length === 0) return MATCH_PRIORITY.title;
	const matches = (text: string): boolean => queryWords.every((word) => text.includes(word));
	if (matches(entry.title)) return MATCH_PRIORITY.title;
	if (matches(entry.description)) return MATCH_PRIORITY.description;
	if (matches(entry.allText)) return MATCH_PRIORITY.metadata;
	return MATCH_PRIORITY.none;
}

function setUrlParam(key: string, values: string[]): void {
	const url = new URL(window.location.href);
	url.searchParams.delete(key);
	for (const value of values) {
		url.searchParams.append(key, value);
	}
	window.history.replaceState(window.history.state, '', url);
}

// Highlights the active filter button(s), or "All" when nothing is selected.
function setPressedButtons(buttons: HTMLButtonElement[], selected: Set<string>): void {
	for (const btn of buttons) {
		const value = btn.dataset.filterValue ?? '';
		const isPressed = value === '' ? selected.size === 0 : selected.has(value);
		btn.setAttribute('aria-pressed', String(isPressed));
	}
}

function getSelectedFiltersFromUrl(
	filterKey: string,
	buttons: HTMLButtonElement[],
	params: URLSearchParams,
	allowMultiple: boolean,
): Set<string> {
	const validValues = new Set(buttons.map((b) => b.dataset.filterValue ?? ''));
	const rawParams = params.getAll(filterKey);
	const matched = rawParams
		.map((v) => v.trim().toLowerCase())
		.filter((v) => v !== '' && validValues.has(v));
	const selected = new Set(allowMultiple ? matched : matched.slice(0, 1));

	// Clean up stale/invalid or truncated URL params
	if (rawParams.length !== selected.size) {
		setUrlParam(filterKey, [...selected]);
	}
	return selected;
}

function attachFilterButtonClicks(
	filterKey: string,
	buttons: HTMLButtonElement[],
	allowMultiple: boolean,
	selected: Set<string>,
	onChange: () => void,
): void {
	for (const btn of buttons) {
		btn.addEventListener('click', () => {
			const clicked = btn.dataset.filterValue ?? '';

			if (!clicked) {
				// Clicking "All" clears every selection in this group.
				selected.clear();
			} else if (allowMultiple) {
				if (selected.has(clicked)) selected.delete(clicked);
				else selected.add(clicked);
			} else {
				const wasActive = selected.has(clicked);
				selected.clear();
				if (!wasActive) selected.add(clicked);
			}

			setPressedButtons(buttons, selected);
			setUrlParam(filterKey, [...selected]);
			onChange();
		});
	}
}

// Extracts searchable text and `data-filters` from each `<li>` in the list.
function readDomEntries(listEl: HTMLElement): DomEntry[] {
	const entryEls = listEl.querySelectorAll<HTMLLIElement>(':scope > li');
	return Array.from(entryEls, (el) => {
		let filters: Record<string, string[]> = {};
		try {
			const parsed: unknown = JSON.parse(el.dataset.filters || '{}');
			if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
				filters = parsed as Record<string, string[]>;
			}
		} catch {}
		return {
			el,
			title: el.querySelector('.entry-title')?.textContent?.trim().toLowerCase() ?? '',
			description: el.querySelector('.entry-description')?.textContent?.trim().toLowerCase() ?? '',
			// Other text, as well as filter values (what tags, statuses, etc it has)
			allText: `${el.textContent ?? ''} ${Object.values(filters).flat().join(' ')}`.toLowerCase(),
			filters,
		};
	});
}

// Shows/hides entries matching active filters + query, and sorts by relevance or date.
function filterAndSortEntries(
	listEl: HTMLElement,
	entries: DomEntry[],
	activeFilters: Record<string, Set<string>>,
	rawQuery: string,
	sortMode: SortMode,
	statusEl: HTMLElement | null,
): void {
	const queryWords = getQueryWords(rawQuery);
	const sortByRelevance = sortMode === 'relevance' && queryWords.length > 0;
	let visibleCount = 0;

	const ranked = entries.map((entry) => {
		// An entry must contain every selected value across every active filter group.
		const matchesFilterButtons = Object.entries(activeFilters).every(([key, selected]) =>
			[...selected].every((val) => entry.filters[key]?.includes(val)),
		);
		const priority = matchesFilterButtons
			? getMatchPriority(entry, queryWords)
			: MATCH_PRIORITY.none;
		// Hides if doesn't match filters
		const isVisible = priority !== MATCH_PRIORITY.none;
		entry.el.hidden = !isVisible;
		if (isVisible) visibleCount++;
		return { entry, priority };
	});

	// `ranked` starts in original date order; stable sort preserves it on ties.
	if (sortByRelevance) {
		ranked.sort((a, b) => a.priority - b.priority);
	}

	// Reorder DOM `<li>` elements when order changes
	const orderedEls = ranked.map(({ entry }) => entry.el);
	const orderChanged = orderedEls.some((el, idx) => listEl.children[idx] !== el);
	if (orderChanged) {
		listEl.append(...orderedEls);
	}

	if (statusEl) {
		statusEl.textContent = visibleCount === 0 ? 'No matching entries.' : '';
	}
}

// Connects the search input and filter buttons inside one FilterableList container.
function connectSearchFilter(containerEl: HTMLElement): void {
	const searchControlsEl = containerEl.querySelector<HTMLElement>('[data-search-filter]');
	const listEl = containerEl.querySelector<HTMLElement>('[data-entry-list]');
	if (!searchControlsEl || !listEl) return;

	const entries = readDomEntries(listEl);
	if (entries.length === 0) return;

	searchControlsEl.hidden = false;

	const inputEl = searchControlsEl.querySelector<HTMLInputElement>('[data-search-input]');
	const statusEl = searchControlsEl.querySelector<HTMLElement>('[data-status-msg]');
	const activeFilters: Record<string, Set<string>> = {};
	let sortMode: SortMode = 'relevance';
	const updateList = (): void =>
		filterAndSortEntries(listEl, entries, activeFilters, inputEl?.value ?? '', sortMode, statusEl);

	const sortingModeButtonEls = Array.from(
		searchControlsEl.querySelectorAll<HTMLButtonElement>('[data-sort-mode]'),
	);
	// Add event listeners to change sorting mode
	for (const btnEl of sortingModeButtonEls) {
		btnEl.addEventListener('click', () => {
			sortMode = btnEl.dataset.sortMode === 'date' ? 'date' : 'relevance';
			for (const otherEl of sortingModeButtonEls) {
				otherEl.setAttribute('aria-pressed', String(otherEl.dataset.sortMode === sortMode));
			}
			updateList();
		});
	}

	// Press buttons from search params
	const params = new URLSearchParams(window.location.search);
	for (const groupEl of searchControlsEl.querySelectorAll<HTMLElement>('[data-filter-group]')) {
		const filterKey = groupEl.dataset.filterKey ?? '';
		if (!filterKey) continue;
		const allowMultiple = groupEl.hasAttribute('data-filter-multiple');
		const filterButtonEls = Array.from(
			groupEl.querySelectorAll<HTMLButtonElement>('[data-filter-value]'),
		);

		const selected = getSelectedFiltersFromUrl(filterKey, filterButtonEls, params, allowMultiple);
		activeFilters[filterKey] = selected;
		setPressedButtons(filterButtonEls, selected);
		attachFilterButtonClicks(filterKey, filterButtonEls, allowMultiple, selected, updateList);
	}

	inputEl?.addEventListener('input', updateList);
	updateList();
}

export function initSearchFilters(): void {
	for (const containerEl of document.querySelectorAll<HTMLElement>('[data-filterable-list]')) {
		connectSearchFilter(containerEl);
	}
}
