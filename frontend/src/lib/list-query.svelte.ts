import {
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

type Common = { field: string; label: string };

export type FilterDescriptor = Common &
	(
		| {
				/** One value out of a fixed set. */
				type: 'select';
				options: FilterOption[];
				/** Defaults to `eq`. */
				operator?: FilterOperator;
		  }
		| {
				/** Type to narrow a long list - countries, card names, job names. */
				type: 'autocomplete';
				/** The items to complete against, when the page already has them. */
				options?: FilterOption[];
				/** For a list too long to hold, or one the server has to search. */
				fetch?: (search: string) => Promise<FilterOption[]>;
				/** Several values at once, sent as `in`. Default: a single `eq`. */
				multiple?: boolean;
		  }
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
		get active() {
			return filters.length;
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

		clearAll() {
			filters = [];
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
