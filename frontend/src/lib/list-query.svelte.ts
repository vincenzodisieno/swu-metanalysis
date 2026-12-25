import { replaceState } from '$app/navigation';
import { page } from '$app/state';
import {
	decodeListQuery,
	encodeListQuery,
	type FilterOperator,
	type FilterValue,
	type ListFilter,
	type ListQuery,
	type ListSort,
	type SortDirection
} from '$shared/list_query';

/**
 * One list page's filter bar and column order, as state.
 *
 * A page declares what it offers as a descriptor array and holds one of these;
 * everything else - the bar, the sortable headers, the request - reads from it.
 * The encoded `param` is what goes on the wire, and it doubles as the reset key
 * an infinite table watches: any change to a filter or to the order is a
 * different list, and the table has to start over from the first page.
 */
export type FilterOption = { value: string; label: string };

type Common = {
	field: string;
	label: string;
	/**
	 * How the bar tells two controls apart when they write the same filter.
	 *
	 * A period and a free date range are both a range on `date`: one underlying
	 * filter, two ways to set it, so picking a period fills the range picker and
	 * a hand-typed range simply matches no period. Defaults to the field.
	 */
	key?: string;
	/**
	 * Filters this one invalidates when it changes.
	 *
	 * The scope filters narrow each other: sets belong to a format and periods
	 * belong to a set, so changing the format leaves a set that may not exist
	 * under it - a filter that quietly narrows to nothing. Declared here rather
	 * than hard-coded in the bar, which knows nothing about what a set is.
	 */
	clears?: string[];
	/**
	 * Always on the bar, set or not, because no figure on the page can be read
	 * without knowing it. The rest wait behind one button until they are used.
	 */
	pinned?: boolean;
	/** What the bar says while the filter is off: "All formats". */
	anyLabel?: string;
	/** What the bar says while it is on, where the value alone would not: "Without Vanquish". */
	chip?: (value: string) => string;
};

/** A stretch of time in which the legal pool did not move; see FormatPeriod. */
/**
 * `open` means the stretch has no end yet: see FormatPeriod on the backend. The
 * filter writes it as a lower bound alone, so a scope saved today still means
 * "since that ban" next weekend rather than "the fortnight that existed when I
 * clicked".
 */
export type PeriodOption = FilterOption & { from: string; to: string; open: boolean };

export type FilterDescriptor = Common &
	(
		| {
				/** Type to narrow a list - countries, card names, job names, or a fixed set. */
				type: 'autocomplete';
				/** The items to complete against, when the page already has them. */
				options?: FilterOption[];
				/** For a list too long to hold, or one the server has to search. */
				fetch?: (search: string) => Promise<FilterOption[]>;
				/** Several values at once, sent as `in`. Default: a single `eq`. */
				multiple?: boolean;
		  }
		| { type: 'period'; options: PeriodOption[] }
		| { type: 'dateRange' }
		| { type: 'text' }
	);

export type ListQueryState = ReturnType<typeof createListQuery>;

export function createListQuery(initial: Partial<ListQuery> = {}) {
	let filters = $state<ListFilter[]>(initial.filters ?? []);
	let sort = $state<ListSort[]>(initial.sort ?? []);

	function find(field: string): ListFilter | undefined {
		return filters.find((filter) => filter.field === field);
	}

	return {
		get filters() {
			return filters;
		},
		get sort() {
			return sort;
		},
		/** The `q` parameter every list endpoint takes. */
		get param() {
			return encodeListQuery({ filters, sort });
		},
		valueOf(field: string): FilterValue | undefined {
			return find(field)?.value;
		},

		/** An empty string, empty array or null clears the field instead. */
		set(field: string, operator: FilterOperator, value: FilterValue | null | undefined) {
			const empty =
				value === null ||
				value === undefined ||
				value === '' ||
				(Array.isArray(value) && value.length === 0);
			const rest = filters.filter((filter) => filter.field !== field);
			filters = empty ? rest : [...rest, { field, operator, value }];
		},

		clear(field: string) {
			filters = filters.filter((filter) => filter.field !== field);
		},

		/**
		 * Replaces filters and order at once, for a query being restored wholesale
		 * - a link, or the two halves of a comparison changing places.
		 */
		replace(next: ListQuery) {
			filters = next.filters;
			sort = next.sort;
		},

		/** Replaces the order wholesale, for a query being restored from a link. */
		setSort(entries: ListSort[]) {
			sort = entries;
		},

		directionOf(field: string): SortDirection | null {
			return sort.find((entry) => entry.field === field)?.direction ?? null;
		},

		/**
		 * Cycles one column through descending, ascending, unsorted.
		 *
		 * Descending first because every sortable column here is a quantity, and
		 * "most matches" is the question being asked far more often than "fewest".
		 * One column at a time: a second click on a different header replaces the
		 * order rather than adding a tiebreak nothing in the UI could show.
		 */
		toggleSort(field: string) {
			const current = sort.find((entry) => entry.field === field)?.direction ?? null;
			const next: SortDirection | null =
				current === null ? 'desc' : current === 'desc' ? 'asc' : null;
			sort = next === null ? [] : [{ field, direction: next }];
		}
	};
}

/**
 * The two ends of a date filter, whichever operator it was stored under: one end
 * alone is a `gte` or an `lte` with a bare string.
 */
export function dateBounds(query: ListQueryState, field: string): { from?: string; to?: string } {
	const filter = query.filters.find((candidate) => candidate.field === field);
	if (!filter) return {};
	if (Array.isArray(filter.value)) {
		return { from: String(filter.value[0]), to: String(filter.value[1]) };
	}
	if (filter.operator === 'gte') return { from: String(filter.value) };
	if (filter.operator === 'lte') return { to: String(filter.value) };
	return {};
}

/**
 * The way out of a list its own filters have emptied.
 *
 * Returns nothing when no filter is applied, so a genuinely empty table still
 * says "nothing here yet" rather than offering to clear filters that are not
 * on. Only the filters the page draws, for the same reason FilterBar counts
 * only those: a page can narrow by a scope it does not show, and a button
 * promising to clear everything would have to clear that too.
 */
export function clearFiltersAction(
	descriptors: FilterDescriptor[],
	query: ListQueryState,
	label: string
): { label: string; onclick: () => void } | undefined {
	const applied = descriptors.some((descriptor) => query.valueOf(descriptor.field) !== undefined);
	if (!applied) return undefined;

	return {
		label,
		onclick: () => {
			for (const descriptor of descriptors) query.clear(descriptor.field);
		}
	};
}

/** The parameter a shared link carries its view in; the same name the API uses. */
const URL_PARAM = 'q';

/**
 * The view someone was sent, when the address bar is carrying one.
 *
 * A link is only a link if it says something: an empty query is treated as no
 * query at all, so a page that has written `?q={}` still seeds from the
 * reader's own scope rather than from its own leftovers.
 */
export function urlListQuery(): ListQuery | null {
	if (typeof window === 'undefined') return null;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read once at setup and discarded; the address bar is not reactive state this holds
	const raw = new URL(window.location.href).searchParams.get(URL_PARAM);
	if (!raw) return null;
	const parsed = decodeListQuery(raw);
	return parsed.filters.length === 0 && parsed.sort.length === 0 ? null : parsed;
}

/**
 * Keeps `?q=` in step with the query, so the address bar is the view.
 *
 * Without this a filtered table has the same URL as an unfiltered one, and
 * "look at this" has to be said in words. `replaceState` rather than a
 * navigation: changing a filter is not a page the back button should have to
 * walk through, and the data is re-fetched by the query's own effect either
 * way.
 *
 * Written from `window.location` and compared against what this page last
 * wrote, not against `page.url`: `replaceState` does not produce a navigation,
 * so the store keeps reporting the address the page was opened on and every
 * comparison against it would look like a change.
 */
export function bindQueryToUrl(query: ListQueryState, ready: () => boolean = () => true) {
	let lastWritten: string | null = null;

	$effect(() => {
		const param = query.param;
		const empty = query.filters.length === 0 && query.sort.length === 0;
		if (!ready()) return;

		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a throwaway used to build one string; nothing reads it back, so there is no reactivity to lose
		const next = new URL(window.location.href);
		if (empty) next.searchParams.delete(URL_PARAM);
		else next.searchParams.set(URL_PARAM, param);

		if (next.href === lastWritten || next.href === window.location.href) return;
		lastWritten = next.href;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with one search param changed, not a route to resolve
		replaceState(next, page.state);
	});
}
