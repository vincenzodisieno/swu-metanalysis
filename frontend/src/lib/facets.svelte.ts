import { api } from '$lib/services/client';
import { m } from '$lib/paraglide/messages';
import {
	bindQueryToUrl,
	createListQuery,
	urlListQuery,
	type FilterDescriptor,
	type FilterOption,
	type ListQueryState,
	type PeriodOption
} from '$lib/list-query.svelte';
import { scopeState } from '$lib/scope.svelte';
import { formatDate } from '$lib/utils';
import { PLACEMENT_CUTS, PLACEMENT_FIELD, STICKY_SCOPE_FIELDS } from '$shared/list_query';

// Filter values are fetched once per session: sets, countries and event types
// are whatever has been imported, not a maintained list.
export { DEFAULT_FORMAT } from '$shared/tournaments';
import { DEFAULT_FORMAT } from '$shared/tournaments';

type Period = {
	id: string;
	format: string;
	set: string;
	from: string;
	to: string;
	/** The cards whose change opened this stretch; null for the first one. */
	openedBy: string | null;
	/** Nothing has ended it yet; see PeriodOption. */
	open: boolean;
};

type Facets = {
	formats: string[];
	sets: string[];
	countries: string[];
	types: string[];
	/** The ranked event tiers, lowest first; see DEFAULT_EVENT_LEVELS. */
	levels: { type: string; rank: number }[];
	latestSet: string | null;
	periods: Period[];
};

const EMPTY: Facets = {
	formats: [],
	sets: [],
	countries: [],
	types: [],
	levels: [],
	latestSet: null,
	periods: []
};

function createFacetsState() {
	let facets = $state<Facets | null>(null);
	let inFlight: Promise<void> | null = null;

	/** `fresh` asks again even when an answer is held, after the ladder was edited. */
	function load(fresh = false): Promise<void> {
		if (fresh) inFlight = null;
		if (inFlight) return inFlight;
		inFlight = api
			.request('tournaments.tournaments.facets', {})
			.safe()
			.then(([result, error]) => {
				// On error every filter offers nothing, as with an empty database.
				facets = error ? EMPTY : (result.data as Facets);
			});
		return inFlight;
	}

	const options = (values: string[]): FilterOption[] =>
		values.map((value) => ({ value, label: value }));

	return {
		load,
		/** Pages must not fetch before this; see createScopedListQuery. */
		get ready() {
			return facets !== null;
		},
		get latestSet() {
			return facets?.latestSet ?? null;
		},
		get formats() {
			return options(facets?.formats ?? []);
		},
		get sets() {
			return options(facets?.sets ?? []);
		},
		get countries() {
			return options(facets?.countries ?? []);
		},
		get types() {
			return options(facets?.types ?? []);
		},
		/** Lowest first, each labelled as the floor it sets: "PQ and above". */
		get levels(): FilterOption[] {
			return (facets?.levels ?? []).map((level) => ({
				value: level.type,
				label: m.filter_level_option({ type: level.type })
			}));
		},
		/**
		 * Read off the periods, the only data that knows which format a set was
		 * played in (Eternal did not exist for the first year).
		 */
		setsFor(format: string): FilterOption[] {
			if (!format) return options(facets?.sets ?? []);
			const order = facets?.sets ?? [];
			const own = new Set(
				(facets?.periods ?? []).filter((period) => period.format === format).map((p) => p.set)
			);
			return options(order.filter((set) => own.has(set)));
		},
		/**
		 * The stretch before the one these dates name, for a period that has just
		 * opened and holds no tournaments yet. Walks the whole format, not one set,
		 * because a set's first period follows the previous set's last.
		 */
		previousPeriod(format: string, from: string, to: string): PeriodOption | null {
			if (!format || !from || !to) return null;

			const own = (facets?.periods ?? [])
				.filter((period) => period.format === format)
				.sort((a, b) => a.from.localeCompare(b.from));

			const index = own.findIndex((period) => period.from === from && period.to === to);
			const before = index > 0 ? own[index - 1] : null;
			if (!before) return null;

			return (
				this.periodsFor(format, before.set).find((option) => option.value === before.id) ?? null
			);
		},

		/**
		 * "From this change to the end of the set". Skipped for the first stretch
		 * (that is the whole set) and the last (already its own "since").
		 */
		cumulativePeriodsFor(format: string, set: string): PeriodOption[] {
			if (!format || !set) return [];
			const own = (facets?.periods ?? []).filter(
				(period) => period.format === format && period.set === set
			);
			const last = own.at(-1);
			if (!last || own.length < 3) return [];

			return own.slice(1, -1).map((period) => ({
				value: `${period.id}+`,
				open: last.open,
				label: last.open
					? m.filter_period_since_onward({
							from: formatDate(period.from),
							cards: period.openedBy ?? ''
						})
					: m.filter_period_through({
							from: formatDate(period.from),
							to: formatDate(last.to),
							cards: period.openedBy ?? ''
						}),
				from: period.from,
				to: last.to
			}));
		},

		/**
		 * Empty until format and set are chosen, and when the set was never cut:
		 * a single segment is the set filter already applied.
		 */
		periodsFor(format: string, set: string): PeriodOption[] {
			if (!format || !set) return [];
			const own = (facets?.periods ?? []).filter(
				(period) => period.format === format && period.set === set
			);
			if (own.length < 2) return [];
			return own.map((period) => ({
				value: period.id,
				open: period.open,
				// Formatted here, not by the API, so dates read like the rest of the UI.
				label: period.open
					? period.openedBy
						? m.filter_period_since_after({
								from: formatDate(period.from),
								cards: period.openedBy
							})
						: m.filter_period_since({ from: formatDate(period.from) })
					: period.openedBy
						? m.filter_period_after({
								from: formatDate(period.from),
								to: formatDate(period.to),
								cards: period.openedBy
							})
						: m.filter_period_range({
								from: formatDate(period.from),
								to: formatDate(period.to)
							}),
				from: period.from,
				to: period.to
			}));
		}
	};
}

export const facetsState = createFacetsState();

/**
 * Field names must match the backend's TOURNAMENT_SCOPE_FIELDS: a mismatch
 * filters nothing, silently. A function so the Paraglide labels follow the
 * locale (wrap it in `$derived`). All single-valued: two sets, formats or
 * countries averaged together describe a meta nobody played.
 */
export function tournamentFilters(query?: ListQueryState): FilterDescriptor[] {
	const valueOf = (field: string) => String(query?.valueOf(field) ?? '');
	const format = valueOf('format');
	const set = valueOf('set');

	// Format, set, period: each narrows the next, and changing one clears those
	// below, or a leftover choice would silently return nothing.
	return [
		{
			field: 'format',
			label: m.filter_format(),
			anyLabel: m.filter_any_format(),
			pinned: true,
			type: 'autocomplete',
			options: facetsState.formats,
			clears: ['set', 'date']
		},
		{
			field: 'set',
			label: m.filter_set(),
			anyLabel: m.filter_any_set(),
			pinned: true,
			type: 'autocomplete',
			options: facetsState.setsFor(format),
			clears: ['date']
		},
		{
			key: 'period',
			field: 'date',
			label: m.filter_period(),
			pinned: true,
			type: 'period',
			// Each "since" right after the stretch it starts with, in play order.
			options: [
				...facetsState.periodsFor(format, set),
				...facetsState.cumulativePeriodsFor(format, set)
			].sort(
				(a, b) =>
					a.from.localeCompare(b.from) ||
					Number(a.value.endsWith('+')) - Number(b.value.endsWith('+'))
			)
		},
		{
			field: 'country',
			label: m.filter_country(),
			type: 'autocomplete',
			options: facetsState.countries
		},
		{ field: 'type', label: m.filter_type(), type: 'autocomplete', options: facetsState.types },
		// One value, the floor ("this tier and above"), not a list of types to tick.
		{ field: 'level', label: m.filter_level(), type: 'autocomplete', options: facetsState.levels },
		{ field: 'date', label: m.filter_date(), type: 'dateRange' }
	];
}

/**
 * The tournament filters plus the placement cut, for pages whose rows are
 * decks. Single-valued: a cut is cumulative (16 contains 8).
 */
export function deckFilters(
	query?: ListQueryState,
	/** False where the page draws placement as its own control, so two cannot disagree. */
	options?: { placement?: boolean }
): FilterDescriptor[] {
	const bar = tournamentFilters(query);
	if (options?.placement === false) return bar;

	return [
		...bar,
		{
			field: PLACEMENT_FIELD,
			label: m.filter_placement(),
			type: 'autocomplete',
			options: PLACEMENT_CUTS.map((cut) => ({
				value: String(cut),
				label: m.filter_placement_cut({ cut })
			}))
		}
	];
}

/**
 * A list query seeded from, in order: the opening link, the reader's stored
 * scope, then the default (newest set, Premier). Do not fetch before `ready`,
 * or the whole archive flashes before the scope applies.
 */
export function createScopedListQuery() {
	const query = createListQuery();
	let ready = $state(false);

	// A linked view belongs to its sender: it seeds the page but is not stored,
	// so the first write is skipped.
	let fromLink = false;

	// Seeds once: re-applying would put back a chip the reader just removed.
	$effect(() => {
		facetsState.load();
		scopeState.load();
		if (ready || !facetsState.ready || !scopeState.ready) return;

		const linked = urlListQuery();
		const stored = scopeState.filters;

		if (linked !== null) {
			fromLink = true;
			for (const filter of linked.filters) query.set(filter.field, filter.operator, filter.value);
			query.setSort(linked.sort);
		} else if (stored === null) {
			// `eq` is what the bar writes for a single-valued filter; any other
			// operator leaves the chip looking empty while the filter is on.
			if (facetsState.latestSet) query.set('set', 'eq', facetsState.latestSet);
			query.set('format', 'eq', DEFAULT_FORMAT);
		} else {
			for (const filter of stored) query.set(filter.field, filter.operator, filter.value);
		}
		ready = true;
	});

	// Saved on every change: no tab-close event is reliable, and scopeState drops
	// writes when the scope has not moved.
	$effect(() => {
		const filters = query.filters;
		if (!ready) return;
		if (fromLink) {
			fromLink = false;
			return;
		}
		scopeState.save(filters.filter((filter) => isScopeField(filter.field)));
	});

	bindQueryToUrl(query, () => ready);

	return {
		query,
		/** False until the scope is in place; nothing should fetch before. */
		get ready() {
			return ready;
		}
	};
}

/**
 * A list query with no stored scope, for player pages: a record is a career,
 * and scoping it made the table row disagree with the page it opened. Seeded
 * synchronously so a linked view is fetched once.
 */
export function createCareerListQuery() {
	const query = createListQuery(urlListQuery() ?? {});

	$effect(() => {
		facetsState.load();
	});

	bindQueryToUrl(query);

	return query;
}

const SCOPE_FIELDS = new Set<string>(STICKY_SCOPE_FIELDS);

const isScopeField = (field: string) => SCOPE_FIELDS.has(field);
