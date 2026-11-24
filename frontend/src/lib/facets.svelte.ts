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

/**
 * The values the tournament filters can take, and the scope every data page
 * starts in.
 *
 * Fetched once per session, like the card art index: sets, countries and event
 * types are facts about what has been imported, not a list anyone maintains, so
 * the filter bar has to ask the API what exists before it can offer it.
 *
 * The default scope is the newest set, Premier only. A meta table averaged over
 * every set that ever existed describes no format anyone is playing - but it is
 * a default, not a rule, so it arrives as two ordinary filter chips the reader
 * can take off.
 */
// Re-exported rather than spelled again: the backend already says which
// format "the meta" means, and the weekly report defaults to the same word.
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
				// An empty set of facets simply means every filter offers nothing,
				// which is the same as a database with no tournaments in it yet.
				facets = error ? EMPTY : (result.data as Facets);
			});
		return inFlight;
	}

	const options = (values: string[]): FilterOption[] =>
		values.map((value) => ({ value, label: value }));

	return {
		load,
		/** Until this is true a page cannot know what to ask for; see scoped(). */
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
		 * The sets played in one format, in release order.
		 *
		 * Read off the periods rather than off the flat set list, because the
		 * periods are the only thing that knows which format a set was played in:
		 * Eternal did not exist for the first year, and offering its sets under it
		 * would offer a filter that can only return nothing.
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
		 * The segments one set was cut into, for one format.
		 *
		 * Empty until both are chosen, and empty again when the set was never cut:
		 * a single segment is the set itself, and offering it would be offering the
		 * filter that is already applied.
		 */
		/**
		 * The stretch before the one these dates name, across sets if need be.
		 *
		 * A period that has just opened - the week after a ban - has no tournaments
		 * in it until the first weekend, and a page that answers that with an empty
		 * table has lost the reader for a reason that is not their fault. Walking
		 * back needs the whole format's periods in order, not one set's, because
		 * the first period of a set is preceded by the last of the one before.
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
		 * Every stretch from one change to the end of the set, beside the
		 * stretches between two changes.
		 *
		 * A set cut twice - Homeworlds by the November suspensions and then by
		 * Icons - is three periods, and "since the ban" is two of them: the
		 * question somebody asks after a change is what the format has been
		 * since, not what it was until the next one. Not offered for the first
		 * stretch, which reaches the end of the set and is the set itself, nor for
		 * the last, which is already its own "since".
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

		periodsFor(format: string, set: string): PeriodOption[] {
			if (!format || !set) return [];
			const own = (facets?.periods ?? []).filter(
				(period) => period.format === format && period.set === set
			);
			if (own.length < 2) return [];
			return own.map((period) => ({
				value: period.id,
				open: period.open,
				/*
				 * Written here rather than by the API, which sent the two ISO dates
				 * glued together: a date has to be written the way the rest of the
				 * interface writes one, and `2025-07-13` in a filter full of
				 * `13/07/2025` reads as a value that escaped rather than a label.
				 */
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
 * The tournament filters, as one array rather than four copies of it.
 *
 * Every data page narrows by the same five things and has to spell them the way
 * the backend's TOURNAMENT_SCOPE_FIELDS does; a page that wrote `country` where
 * another wrote `tournamentCountry` would filter nothing and say so nowhere.
 *
 * A function, not a constant: the labels are Paraglide calls, so they have to be
 * read where the locale is reactive - the caller wraps this in `$derived`.
 *
 * All single-valued. Two sets or two formats averaged together describe a meta
 * nobody played, and the same goes for two countries: the answer is a blend of
 * two answers, and a reader cannot tell from the number which one they got.
 */
export function tournamentFilters(query?: ListQueryState): FilterDescriptor[] {
	const valueOf = (field: string) => String(query?.valueOf(field) ?? '');
	const format = valueOf('format');
	const set = valueOf('set');

	/*
	 * Format first, then set, then the stretch inside the set.
	 *
	 * Each one narrows what the next can offer, and changing one clears the ones
	 * below it: a set belongs to a format and a period belongs to a set, so a
	 * leftover choice from the previous format is a filter that returns nothing
	 * while looking like it returns something.
	 */
	return [
		{
			field: 'format',
			label: m.filter_format(),
			type: 'autocomplete',
			options: facetsState.formats,
			clears: ['set', 'date']
		},
		{
			field: 'set',
			label: m.filter_set(),
			type: 'autocomplete',
			options: facetsState.setsFor(format),
			clears: ['date']
		},
		{
			key: 'period',
			field: 'date',
			label: m.filter_period(),
			type: 'period',
			// Each "since" right after the stretch it starts with, so the list reads
			// in the order the set was played.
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
		// "This tier and above": one value, the floor, rather than a list of
		// types to tick - which is the question a reader actually asks.
		{ field: 'level', label: m.filter_level(), type: 'autocomplete', options: facetsState.levels },
		{ field: 'date', label: m.filter_date(), type: 'dateRange' }
	];
}

/**
 * ...plus the cut, for the pages whose rows are decks rather than events.
 *
 * Only meta and matchups get this one: it narrows to the entries that placed,
 * which is a question a tournament list or a player list cannot answer.
 *
 * Single-valued like the rest, and for its own reason too: a cut is cumulative -
 * 16 already contains 8 - so picking several would only ever mean the widest.
 */
export function deckFilters(
	query?: ListQueryState,
	/**
	 * The standings page draws the placement as an axis of its own - every deck,
	 * the cut, the winners - rather than as a chip in the bar, and offering both
	 * would be two controls for one setting that could disagree on screen.
	 */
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
 * A list query already narrowed to the reader's scope, for the pages whose
 * numbers only mean something inside one.
 *
 * The seeding waits for the facets and the stored scope rather than guessing a
 * set name, so a page must not fetch before `ready` - firing early would show
 * the whole archive for a moment and then replace it, which reads as the
 * numbers changing on their own.
 *
 * Three sources, in this order: the link the page was opened with, the scope
 * the reader last left, then the defaults. A link has to win, or sending
 * someone a view would show them their own.
 */
export function createScopedListQuery() {
	const query = createListQuery();
	let ready = $state(false);

	// A view arrived by link belongs to whoever sent it, so it seeds the page
	// without becoming this reader's stored scope. The first write is skipped
	// for exactly that reason; anything they change afterwards is theirs.
	let fromLink = false;

	// Called during a component's setup, so an effect belongs to that component
	// and stops with it. The seeding runs once: after it, the chips are ordinary
	// filters the reader owns, and re-applying them would put back whichever one
	// they had just taken off.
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
			// `eq`, the operator the bar itself writes for a single-valued filter:
			// seeding a different one would leave the chip looking empty while the
			// filter was on.
			if (facetsState.latestSet) query.set('set', 'eq', facetsState.latestSet);
			query.set('format', 'eq', DEFAULT_FORMAT);
		} else {
			for (const filter of stored) query.set(filter.field, filter.operator, filter.value);
		}
		ready = true;
	});

	// Written back on every change rather than on leaving the page: there is no
	// event for closing a tab that can be relied on, and the write is one small
	// request that the state itself drops when the scope has not moved.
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
 * A list query with no scope at all, for the pages that must never be narrowed
 * behind the reader's back.
 *
 * The player pages use this. A player's record is a career: hiding the events
 * outside the current set is not a smaller answer, it is a different question,
 * and it made the row in the table disagree with the page it opened. Filters
 * are still offered - they just belong to this page and are never written back
 * to the stored scope.
 *
 * Seeded synchronously rather than in an effect, so a page opened from a link
 * fetches the linked view once instead of fetching everything and replacing it.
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
