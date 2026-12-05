<script lang="ts">
	import Input from '$lib/components/common/Input.svelte';
	import CsvButton from '$lib/components/common/CsvButton.svelte';
	import type { CsvColumn } from '$lib/csv';
	import Layers from '@lucide/svelte/icons/layers';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import ChartBar from '@lucide/svelte/icons/chart-bar';
	import TableIcon from '@lucide/svelte/icons/table';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import Crosshair from '@lucide/svelte/icons/crosshair';
	import { resolve } from '$lib/paths';
	import Button from '$lib/components/common/Button.svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Table, { type Column } from '$lib/components/common/Table.svelte';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import { confidenceFloor, weakClass } from '$lib/confidence';
	import { BAND_CLASS, BAND_LABEL, formatInterval, intervalClass } from '$lib/bands';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import BiasNotice from '$lib/components/common/BiasNotice.svelte';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import MethodLinks from '$lib/components/common/MethodLinks.svelte';
	import Stat from '$lib/components/common/Stat.svelte';
	import { deckFilters, createScopedListQuery, facetsState } from '$lib/facets.svelte';
	import EmptyScopeNotice from '$lib/components/common/EmptyScopeNotice.svelte';
	import TimeWindows from '$lib/components/common/TimeWindows.svelte';
	import type { PeriodOption } from '$lib/list-query.svelte';
	import { clearFiltersAction } from '$lib/list-query.svelte';
	import { decodeListQuery, encodeListQuery, PLACEMENT_FIELD } from '$shared/list_query';
	import {
		DEFAULT_META_DIMENSION,
		isMetaDimension,
		META_DIMENSIONS,
		POPULATION_CUTS,
		type MetaDimension,
		type MetaPopulation
	} from '$shared/meta';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Tabs from '$lib/components/common/Tabs.svelte';
	import MetaBars from '$lib/components/meta/MetaBars.svelte';
	import MetaPlot from '$lib/components/meta/MetaPlot.svelte';
	import ScatterChart from '@lucide/svelte/icons/chart-scatter';
	import MetaSplit from '$lib/components/meta/MetaSplit.svelte';
	import { createReveal } from '$lib/viewport.svelte';
	import { untrack } from 'svelte';
	import { createServerSeed } from '$lib/ssr';
	import type { PageProps } from './$types';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

	let { data }: PageProps = $props();

	/*
	 * Seeded from the server, which answered the address's own question before
	 * the page was sent. Null means that answer did not arrive - the API was
	 * unreachable for a moment - and the effect below fetches it as it always
	 * did, so a hiccup costs the first paint rather than the page.
	 *
	 * `untrack` because the initial value is exactly what is wanted here: from
	 * this point on the table belongs to the reader's filters, and re-seeding it
	 * from the server's answer would undo whatever they had just changed.
	 */
	const server = untrack(() => data);

	let decks = $state<DeckScore[]>(server.decks ?? []);
	let loading = $state(server.decks === null);
	let loadError = $state(false);

	const seed = createServerSeed(server.decks === null ? null : server.q);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	// The placement is an axis here, not a chip; see deckFilters.
	const filters = $derived(deckFilters(query, { placement: false }));
	const clearFilters = $derived(clearFiltersAction(filters, query, m.filters_clear()));

	/**
	 * Three settings that are not filters: at what grain the rows are grouped,
	 * which decks are counted, and whether the answer is a table or bars.
	 *
	 * In the address rather than in the stored scope. A filter narrows what the
	 * numbers are about and belongs to the reader across pages; these three are
	 * how one page is being read right now, and what makes a view worth sending
	 * to somebody - "look at the format by aspect, winners only" is a link or it
	 * is nothing. The browser's back button then walks the readings, which is
	 * what it is for.
	 */
	const dimension = $derived.by(() => {
		const value = page.url.searchParams.get('dimension') ?? '';
		return isMetaDimension(value) ? value : DEFAULT_META_DIMENSION;
	});

	const view = $derived.by(() => {
		const value = page.url.searchParams.get('view');
		return value === 'chart' || value === 'plot' ? value : 'table';
	});

	/* Read off the filter rather than off `placementCut`, which is declared
	   further down: one source, and no ordering to keep in mind. */
	const population = $derived.by(() => {
		const value = query.valueOf(PLACEMENT_FIELD);
		const cut = Number(Array.isArray(value) ? value[0] : value);
		if (!Number.isFinite(cut) || cut <= 0) return 'all';
		return cut <= 1 ? 'winners' : 'cut';
	});

	function setParam(name: string, value: string | null) {
		/* Built from the address bar rather than from `page.url`: the filters are
		   written with `replaceState`, which produces no navigation, so the store
		   still reports the URL the page was opened on - and a link built from it
		   would drop the scope the reader is looking at. See bindQueryToUrl. */
		const url = new URL(window.location.href);
		if (value === null) url.searchParams.delete(name);
		else url.searchParams.set(name, value);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- this is the current URL with one search param changed, not a route to resolve
		goto(url, { replaceState: false, keepFocus: true, noScroll: true });
	}

	/** The population writes the placement filter the whole site already reads. */
	function setPopulation(next: MetaPopulation) {
		const cut = POPULATION_CUTS[next];
		if (cut === null) query.clear(PLACEMENT_FIELD);
		else query.set(PLACEMENT_FIELD, 'eq', String(cut));
	}

	const DIMENSION_LABELS: Record<MetaDimension, () => string> = {
		leaderBase: m.meta_axis_leader_base,
		leader: m.meta_axis_leader,
		base: m.meta_axis_base,
		aspect: m.meta_axis_aspect,
		leaderAspects: m.meta_axis_leader_aspects,
		set: m.meta_axis_set
	};

	const dimensionTabs = $derived(
		META_DIMENSIONS.map((id) => ({ id, label: DIMENSION_LABELS[id]() }))
	);

	const populationTabs = $derived([
		{ id: 'all', label: m.meta_population_all() },
		{ id: 'cut', label: m.meta_population_cut() },
		{ id: 'winners', label: m.meta_population_winners() }
	]);

	/**
	 * Sorted here rather than by the API: the whole table arrives in one
	 * response - it is one row per archetype, not a page of a long list - so
	 * re-ordering it is a comparison, not a round trip.
	 */
	const SORT_VALUE: Record<string, (deck: DeckScore) => number | string> = {
		deck: (deck) => `${deck.leader} ${deck.base}`,
		matches: (deck) => deck.totalMatches,
		win: (deck) => deck.winPercentage,
		metaWin: (deck) => deck.metaWinPercentage,
		meta: (deck) => deck.metaPercentage,
		// How far the shrunk rate clears what the deck's own events made likely: the
		// rate alone puts whatever was played at small events first, and the raw one
		// makes a deck taken to a single event and cut once a 100% converter.
		conversion: (deck) =>
			deck.conversionPercentage === null || !deck.expectedConversionPercentage
				? -1
				: deck.conversionPercentage / deck.expectedConversionPercentage,
		relevance: (deck) => deck.metaRelevance
	};

	const rows = $derived.by(() => {
		const [entry] = query.sort;
		const pick = entry ? SORT_VALUE[entry.field] : undefined;
		if (!pick) return decks;
		const factor = entry.direction === 'asc' ? 1 : -1;
		return [...decks].sort((a, b) => {
			const left = pick(a);
			const right = pick(b);
			return (left < right ? -1 : left > right ? 1 : 0) * factor;
		});
	});

	/**
	 * The phone list is revealed a screenful at a time.
	 *
	 * The whole ranking arrives in one response - every archetype in the format,
	 * which in a mature set is several hundred - and each card carries a piece of
	 * leader art. Mounting all of them stalled the page for seconds on opening
	 * and left it scrolling badly afterwards. The table above is untouched: on a
	 * screen with room it is rows, not cards, and it scrolls inside its own box.
	 */
	/**
	 * A deck looked for by name, to find where it stands without scrolling a
	 * ranking of several hundred. Narrows what is drawn and nothing else: each
	 * row keeps the rank it has in the whole table, which is the answer.
	 */
	let deckSearch = $state('');
	const fold = (value: string) =>
		value
			.toLowerCase()
			.normalize('NFD')
			.replace(/\p{Diacritic}/gu, '');
	const shown = $derived.by(() => {
		const words = fold(deckSearch).split(/\s+/).filter(Boolean);
		if (words.length === 0) return rows;
		return rows.filter((deck) => {
			const text = fold(`${deck.leader} ${deck.base}`);
			return words.every((word) => text.includes(word));
		});
	});
	const rankOf = (deck: DeckScore) => rows.indexOf(deck) + 1;

	const CARD_PAGE_SIZE = 20;
	const reveal = createReveal(CARD_PAGE_SIZE);
	const cards = $derived(shown.slice(0, reveal.count));

	/** The bar is full at 15%: past that a deck is the one to beat whatever its
	 *  exact share, and a scale that kept growing would flatten every other row. */
	const META_SHARE_CAP = 15;

	/** Read off the scope rather than fixed: see confidenceFloor. */
	const minConversionEntries = $derived(
		confidenceFloor(
			decks.map((deck) => deck.conversionEntries),
			2
		)
	);

	/**
	 * Which columns the table carries, and the reader's say in it.
	 *
	 * The table had seven fixed columns, which is one answer to "what is worth
	 * knowing about a deck" - and the answer differs by who is asking: somebody
	 * building for a qualifier wants the Top 8 rate, somebody testing a matchup
	 * wants the record and the games. Two are not optional: the deck a row is
	 * about, and its position in the order on screen.
	 *
	 * Kept in this browser rather than on the account. It is a preference about
	 * how one page looks, it has to survive a navigation - which is what the plan
	 * asks of it - and storing it on the server would mean a request before the
	 * table can be drawn.
	 */
	const COLUMN_KEYS = [
		'relevance',
		'matches',
		'record',
		'win',
		'metaWin',
		'games',
		'conversion',
		'meta'
	] as const;

	type ColumnKey = (typeof COLUMN_KEYS)[number];

	const DEFAULT_COLUMNS: ColumnKey[] = [
		'relevance',
		'matches',
		'win',
		'metaWin',
		'conversion',
		'meta'
	];

	const COLUMN_STORE = 'meta.columns.v2';
	const LEGACY_COLUMN_STORE = 'meta.columns';

	let columns = $state<ColumnKey[]>(DEFAULT_COLUMNS);

	$effect(() => {
		/* Reading storage can throw outright in a locked-down browser, and a table
		   that does not draw because a preference could not be read is worse than
		   one drawn with the columns everybody starts with. */
		try {
			/* The column the order is read off has been the score and then, for a
			   day, the impact: a reader who had it on wanted the ranking figure,
			   which is relevance again. Dropped silently instead, the table would
			   lose its order column for exactly the people who had bothered to
			   choose. */
			const ranking = (keys: string[]) =>
				keys.flatMap((key) =>
					key === 'total' ? ['metaWin', 'relevance'] : key === 'impact' ? ['relevance'] : [key]
				);
			const stored = localStorage.getItem(COLUMN_STORE);
			if (stored) {
				const wanted = ranking(JSON.parse(stored) as string[]);
				const known = COLUMN_KEYS.filter((key) => wanted.includes(key));
				if (known.length > 0) columns = known;
				return;
			}
			// Read once and moved to the new key, so switching it off afterwards sticks.
			const legacy = localStorage.getItem(LEGACY_COLUMN_STORE);
			if (!legacy) return;
			const wanted = [...ranking(JSON.parse(legacy) as string[]), 'relevance'];
			const known = COLUMN_KEYS.filter((key) => wanted.includes(key));
			if (known.length === 0) return;
			columns = known;
			localStorage.setItem(COLUMN_STORE, JSON.stringify(known));
		} catch {
			// The default stands.
		}
	});

	function toggleColumn(key: ColumnKey) {
		const next = columns.includes(key)
			? columns.filter((column) => column !== key)
			: COLUMN_KEYS.filter((column) => column === key || columns.includes(column));
		columns = next;
		try {
			localStorage.setItem(COLUMN_STORE, JSON.stringify(next));
		} catch {
			// Nothing to do: the choice holds for this visit.
		}
	}

	const COLUMN_LABELS: Record<ColumnKey, () => string> = {
		matches: m.meta_matches,
		record: m.meta_record,
		win: m.meta_win_rate,
		metaWin: m.meta_meta_win_rate,
		games: m.meta_game_win_rate,
		conversion: m.meta_conversion,
		meta: m.meta_share,
		relevance: m.meta_relevance
	};

	/**
	 * Every optional column, in the one order they are ever shown in.
	 *
	 * Declared once rather than assembled in the markup: which of them are on is
	 * the reader's business, but where each one sits is not - a table whose
	 * columns moved about as they were switched on would be a different table
	 * every time.
	 */
	const ALL_COLUMNS: Column<DeckScore>[] = $derived([
		// Beside the name: it is what the order on screen is read off.
		{ key: 'relevance', header: m.meta_relevance(), cell: relevanceCell, sortField: 'relevance' },
		{ key: 'matches', header: m.meta_matches(), cell: matchesCell, sortField: 'matches' },
		{ key: 'record', header: m.meta_record(), cell: recordCell },
		{ key: 'win', header: m.meta_win_rate(), cell: winCell, sortField: 'win' },
		{ key: 'metaWin', header: m.meta_meta_win_rate(), cell: metaWinCell, sortField: 'metaWin' },
		{ key: 'games', header: m.meta_game_win_rate(), cell: gamesCell },
		{
			key: 'conversion',
			header: m.meta_conversion(),
			cell: conversionCell,
			class: 'hidden md:table-cell',
			sortField: 'conversion'
		},
		{ key: 'meta', header: m.meta_share(), cell: metaCell, sortField: 'meta' }
	]);

	/**
	 * The table as a file: every figure the columns can show, whichever are on,
	 * in the order and scope on screen - the CSV is for whoever wants to work the
	 * numbers further, and a column they hid is still one they may want.
	 */
	const CSV_COLUMNS: CsvColumn<DeckScore>[] = [
		{ label: m.csv_leader(), value: (deck) => deck.leader },
		{ label: m.csv_base(), value: (deck) => deck.base },
		{ label: m.csv_aspect(), value: (deck) => deck.aspect },
		{ label: m.csv_entries(), value: (deck) => deck.entries },
		{ label: m.csv_matches(), value: (deck) => deck.totalMatches },
		{ label: m.csv_wins(), value: (deck) => deck.matchWins },
		{ label: m.csv_losses(), value: (deck) => deck.matchLosses },
		{ label: m.csv_draws(), value: (deck) => deck.matchDraws },
		{ label: m.csv_win(), value: (deck) => deck.winPercentage },
		{ label: m.csv_win_raw(), value: (deck) => deck.rawWinPercentage },
		{ label: m.csv_meta_win(), value: (deck) => deck.metaWinPercentage },
		{ label: m.csv_meta_win_raw(), value: (deck) => deck.rawMetaWinPercentage },
		{ label: m.csv_meta_win_low(), value: (deck) => deck.metaWinInterval[0] },
		{ label: m.csv_meta_win_high(), value: (deck) => deck.metaWinInterval[1] },
		{ label: m.csv_band(), value: (deck) => BAND_LABEL[deck.band]() },
		{ label: m.csv_games_win(), value: (deck) => deck.gameWinPercentage },
		{ label: m.csv_meta(), value: (deck) => deck.metaPercentage },
		{ label: m.csv_conversion(), value: (deck) => deck.conversionPercentage },
		{ label: m.csv_conversion_expected(), value: (deck) => deck.expectedConversionPercentage },
		{ label: m.csv_relevance(), value: (deck) => deck.metaRelevance }
	];

	/** The orders worth offering where there are no column headers to click. */
	const SORTS = $derived([
		{ field: 'relevance', label: m.meta_relevance() },
		{ field: 'meta', label: m.meta_share() },
		{ field: 'win', label: m.meta_win_rate() },
		{ field: 'metaWin', label: m.meta_meta_win_rate() },
		{ field: 'conversion', label: m.meta_conversion() }
	]);

	const activeSort = $derived(query.sort[0]?.field ?? 'relevance');

	/** The ceiling on placement in force, for the warning that goes with it. */
	const placementCut = $derived.by(() => {
		const value = query.valueOf(PLACEMENT_FIELD);
		const cut = Number(Array.isArray(value) ? value[0] : value);
		return Number.isFinite(cut) && cut > 0 ? cut : null;
	});

	/** Held out of the markup so the anchor fits one line, which is the only
	 *  place a per-line eslint exemption can be attached to its href. */
	const CARD_CLASS =
		'flex flex-col gap-3 rounded-lg border border-border bg-card p-3 active:bg-accent/50';

	/** Archetype is identified by leader + base, so both travel in the query -
	 *  and an axis that names only one of them opens nothing. */
	function deckHref(deck: DeckScore): string | null {
		return deck.leader && deck.base ? archetypePath(deck.leader, deck.base) : null;
	}

	const metaWinTitle = (deck: DeckScore) =>
		`${BAND_LABEL[deck.band]()}. ${m.meta_interval_title({
			interval: formatInterval(deck.metaWinInterval),
			raw:
				deck.rawMetaWinPercentage === null
					? m.meta_meta_win_none()
					: `${deck.rawMetaWinPercentage.toFixed(1)}%`
		})}`;

	/**
	 * The period on screen when it is not the one that was asked for.
	 *
	 * Null in the ordinary case, which is every case but the first days of a new
	 * period. See EmptyScopeNotice for why an empty table is the wrong answer
	 * there.
	 */
	let fallback = $state<PeriodOption | null>(null);

	const ask = async (q: string, axis: MetaDimension) =>
		api.request('meta.meta.deck_scores', { query: { q, dimension: axis } }).safe();

	/** The same scope with its date bounds replaced. */
	function withPeriod(q: string, period: PeriodOption): string {
		return encodeListQuery({
			filters: [
				...decodeListQuery(q).filters.filter((filter) => filter.field !== 'date'),
				{ field: 'date', operator: 'between', value: [period.from, period.to] }
			],
			sort: decodeListQuery(q).sort
		});
	}

	async function load(q: string, axis: MetaDimension) {
		loading = true;
		loadError = false;
		fallback = null;
		const [result, error] = await ask(q, axis);
		if (error) {
			loading = false;
			loadError = true;
			return;
		}

		/*
		 * Nothing in the scope, and the scope names a period: rather than an empty
		 * table, the one before it, said out loud. Only one step back - two would
		 * be showing a metagame from before a change nobody asked about.
		 */
		if (result.data.length === 0) {
			const dates = decodeListQuery(q).filters.find((filter) => filter.field === 'date');
			const bounds = Array.isArray(dates?.value) ? dates.value.map(String) : null;
			const previous = bounds
				? facetsState.previousPeriod(String(query.valueOf('format') ?? ''), bounds[0], bounds[1])
				: null;

			if (previous) {
				const [earlier] = await ask(withPeriod(q, previous), axis);
				if (earlier && earlier.data.length > 0) {
					decks = earlier.data;
					fallback = previous;
					loading = false;
					reveal.reset();
					return;
				}
			}
		}

		loading = false;
		decks = result.data;
		reveal.reset();
	}

	/** Makes the period on screen the period in the filters, and in the address. */
	function keepFallback() {
		const period = fallback;
		if (!period) return;
		query.set('date', 'between', [period.from, period.to]);
	}

	$effect(() => {
		const axis = dimension;
		// Fetched once per session; the state guards against duplicate calls.
		cardArtState.load();
		// Held until the default scope is in place, so the table is never drawn
		// once over every set and then again over one.
		if (!ready) return;
		// ...and skipped entirely when the reader's scope is the one the server
		// already answered, which is the common case for anybody arriving on a
		// link. Only on the default axis: the server answered for that one.
		if (axis === DEFAULT_META_DIMENSION && seed.covers(query.param)) return;
		load(query.param, axis);
	});
</script>

{#snippet rankCell(deck: DeckScore)}
	<!-- Numbered off the order on screen: reading 1, 2, 3 down a column the
		 reader has just sorted by win rate is the only thing the number can mean. -->
	{@const rank = rankOf(deck)}
	<span
		class={rank === 1
			? 'font-semibold text-primary'
			: rank <= 3
				? 'font-medium text-foreground'
				: 'text-muted-foreground'}
	>
		{rank}
	</span>
{/snippet}

<!-- Art at two thirds of the size it was, names capped shorter: the table has
	 seven columns and the deck one was taking a third of the row on its own,
	 which is what pushed the rest of them off the side of a laptop screen. -->
{#snippet deckBody(deck: DeckScore)}
	{#if deck.leader}
		<CardImage name={deck.leader} type="Leader" class="h-14 w-21 shrink-0 bg-muted" />
	{/if}
	<div class="flex min-w-0 items-center gap-2">
		{#if deck.aspect}
			<span class="h-2.5 w-2.5 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
		{/if}
		<div class="flex min-w-0 flex-col">
			<span class="block max-w-40 truncate font-medium" title={deck.leader || deck.base}>
				{deck.leader || deck.base}
			</span>
			{#if deck.leader && deck.base}
				<span class="block max-w-40 truncate text-sm text-muted-foreground" title={deck.base}>
					{deck.base}
				</span>
			{/if}
		</div>
	</div>
{/snippet}

<!-- Only an archetype has a page to open: on the other axes a row is a leader
	 over all its bases, or a colour, and there is nothing at the end of it. -->
{#snippet deckCell(deck: DeckScore)}
	{#if deckHref(deck)}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- deckHref() resolves the route and appends the archetype as a query string; the rule cannot see through the call -->
		<a href={deckHref(deck)} class="flex items-center gap-2.5 hover:underline">
			{@render deckBody(deck)}
		</a>
	{:else}
		<div class="flex items-center gap-2.5">{@render deckBody(deck)}</div>
	{/if}
{/snippet}

{#snippet matchesCell(deck: DeckScore)}
	{deck.totalMatches}
{/snippet}

{#snippet winCell(deck: DeckScore)}
	<div class="flex flex-col">
		<span class="font-medium tabular-nums {intervalClass(deck.winInterval)}">
			{deck.winPercentage.toFixed(1)}%
		</span>
		<span class="text-sm text-muted-foreground tabular-nums">
			{deck.rawWinPercentage.toFixed(1)}% {m.meta_win_raw_hint()}
		</span>
	</div>
{/snippet}

{#snippet conversionCell(deck: DeckScore)}
	<!-- Grey where it rests on a handful of entries: a deck taken to two big
		 events and cut once is not a 50% converter. The expected rate sits under
		 it because it is what the rate is read against, and the entry count
		 because that is the whole of the caveat. -->
	{#if deck.conversionPercentage === null}
		<span class="text-muted-foreground">—</span>
	{:else}
		<div class="flex flex-col">
			<span class="tabular-nums {weakClass(deck.conversionEntries, minConversionEntries)}">
				{deck.conversionPercentage.toFixed(1)}%
			</span>
			<span class="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
				{m.meta_conversion_expected({
					expected: (deck.expectedConversionPercentage ?? 0).toFixed(1)
				})}
			</span>
			<span class="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
				{m.meta_conversion_detail({
					raw: (deck.rawConversionPercentage ?? 0).toFixed(1),
					entries: deck.conversionEntries
				})}
			</span>
		</div>
	{/if}
{/snippet}

{#snippet metaCell(deck: DeckScore)}
	<div class="flex flex-col gap-1">
		<div class="flex items-center gap-2">
			<span class="w-11 shrink-0 tabular-nums">{deck.metaPercentage.toFixed(1)}%</span>
			<div class="h-2 w-14 overflow-hidden rounded-full bg-muted lg:w-20" aria-hidden="true">
				<div
					class="h-full rounded-full bg-primary"
					style="width: {Math.min(deck.metaPercentage / META_SHARE_CAP, 1) * 100}%"
				></div>
			</div>
		</div>
		<!-- The numerator, because a share is a fraction and the other three
			 columns already carry theirs. -->
		<span class="text-sm text-muted-foreground tabular-nums">
			{m.meta_share_entries({ entries: deck.entries })}
		</span>
	</div>
{/snippet}

<!-- The record behind the rate, for a reader who wants it spelled out: 57% of
	 four hundred and 57% of nine are the same number and not the same claim. -->
{#snippet recordCell(deck: DeckScore)}
	<span class="tabular-nums">
		{m.matchups_record({
			wins: deck.matchWins,
			draws: deck.matchDraws,
			losses: deck.matchLosses
		})}
	</span>
{/snippet}

{#snippet gamesCell(deck: DeckScore)}
	<div class="flex flex-col">
		<span class="tabular-nums">{deck.gameWinPercentage.toFixed(1)}%</span>
		<span class="text-sm text-muted-foreground tabular-nums">
			{m.meta_games_detail({ games: deck.totalGames })}
		</span>
	</div>
{/snippet}

<!-- Coloured on the same thresholds as the win rate it is read against: the
	 two sit side by side, and a deck that is green on one and red on the other
	 is the finding. -->
<!-- The interval under the figure rather than the raw rate: the raw weighted
	 mean leans on two-match matchups and says less than the range does. It
	 stays in the tooltip and in the CSV. -->
{#snippet metaWinCell(deck: DeckScore)}
	<div class="flex flex-col" title={metaWinTitle(deck)}>
		<span class="font-medium tabular-nums {BAND_CLASS[deck.band]}">
			{deck.metaWinPercentage.toFixed(1)}%
		</span>
		<span class="text-sm text-muted-foreground tabular-nums">
			{formatInterval(deck.metaWinInterval)}
		</span>
	</div>
{/snippet}

{#snippet relevanceCell(deck: DeckScore)}
	<span class="font-semibold tabular-nums">{deck.metaRelevance.toFixed(2)}%</span>
{/snippet}

{#snippet deckCard(deck: DeckScore, rank: number)}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- see deckCell -->
	<svelte:element this={deckHref(deck) ? 'a' : 'div'} href={deckHref(deck)} class={CARD_CLASS}>
		<div class="flex items-center gap-3">
			<span
				class="w-5 shrink-0 text-sm tabular-nums {rank === 1
					? 'font-semibold text-primary'
					: 'text-muted-foreground'}"
			>
				{rank}
			</span>
			{#if deck.leader}
				<CardImage name={deck.leader} type="Leader" class="h-14 w-21 shrink-0 bg-muted" />
			{/if}
			<div class="flex min-w-0 flex-1 items-start gap-2">
				{#if deck.aspect}
					<span class="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
				{/if}
				<div class="flex min-w-0 flex-col">
					<span class="truncate text-sm font-medium">{deck.leader || deck.base}</span>
					{#if deck.leader && deck.base}
						<span class="truncate text-xs text-muted-foreground">{deck.base}</span>
					{/if}
				</div>
			</div>
		</div>
		<!-- Three shares over two rates: the two win rates are read against each
			 other, so they share a row, and a half-width cell is what fits
			 "Vittorie sul meta %" at 390px without cutting it short. -->
		<div class="grid grid-cols-12 gap-2 border-t border-border pt-2 text-sm">
			<div class="col-span-4">
				<Stat
					label={m.meta_relevance()}
					value="{deck.metaRelevance.toFixed(2)}%"
					valueClass="font-semibold"
				/>
			</div>
			<div class="col-span-4">
				<Stat label={m.meta_share()} value="{deck.metaPercentage.toFixed(1)}%" />
			</div>
			<div class="col-span-4">
				<Stat
					label={m.meta_conversion()}
					value={deck.conversionPercentage === null
						? '—'
						: `${deck.conversionPercentage.toFixed(1)}%`}
					sample={deck.expectedConversionPercentage === null
						? undefined
						: m.meta_conversion_expected({
								expected: deck.expectedConversionPercentage.toFixed(1)
							})}
					valueClass={deck.conversionPercentage === null
						? ''
						: weakClass(deck.conversionEntries, minConversionEntries)}
				/>
			</div>
			<div class="col-span-6">
				<Stat
					label={m.meta_win_rate()}
					value="{deck.winPercentage.toFixed(1)}%"
					valueClass={intervalClass(deck.winInterval)}
				/>
			</div>
			<div class="col-span-6">
				<Stat
					label={m.meta_meta_win_rate()}
					value="{deck.metaWinPercentage.toFixed(1)}%"
					valueClass={BAND_CLASS[deck.band]}
				/>
			</div>
		</div>
		<p class="text-xs text-muted-foreground tabular-nums">
			{m.meta_card_footnote({
				matches: deck.totalMatches,
				entries: deck.entries,
				raw: deck.rawWinPercentage.toFixed(1)
			})}
		</p>
	</svelte:element>
{/snippet}

<div class="flex flex-col gap-6">
	<!-- The other readings of this same ranking, beside the heading rather than in
		 a band of their own: they are the standings cut a different way - week by
		 week, two scopes against each other, by the cards inside the decks - so
		 they belong to this page, and a row of buttons under the title was eighty
		 pixels of phone before anything a reader came for. -->
	<PageTitle title={m.meta_title()} subtitle={m.meta_subtitle()}>
		{#snippet actions()}
			<Button variant="outline" size="sm" href={resolve('/meta/trend')}>
				{#snippet leadingIcon()}
					<TrendingUp class="size-4" aria-hidden="true" />
				{/snippet}
				{m.trend_link()}
			</Button>
			<Button variant="outline" size="sm" href={resolve('/meta/compare')}>
				{#snippet leadingIcon()}
					<ArrowLeftRight class="size-4" aria-hidden="true" />
				{/snippet}
				{m.compare_link()}
			</Button>
			<Button variant="outline" size="sm" href={resolve('/meta/prepare')}>
				{#snippet leadingIcon()}
					<Crosshair class="size-4" aria-hidden="true" />
				{/snippet}
				{m.prepare_link()}
			</Button>
			<Button variant="outline" size="sm" href={resolve('/cards')}>
				{#snippet leadingIcon()}
					<Layers class="size-4" aria-hidden="true" />
				{/snippet}
				{m.nav_catalog()}
			</Button>
			<CsvButton filename="meta" columns={CSV_COLUMNS} {rows} />
		{/snippet}
	</PageTitle>

	<TimeWindows {query} />

	<FilterBar {filters} {query} />

	<!-- The three settings that are not filters, said out loud instead of hidden
		 in a menu: at what grain, over which decks, drawn how. Each is one tap and
		 each is in the address. -->
	<!-- Stacked, not side by side: on a wide screen the two strips would fit one
		 row, but the axis tabs and the two controls beside them are read in that
		 order, and putting them level made the eye start in the middle. The fifty
		 pixels are worth less than the reading order. -->
	<div class="flex flex-col gap-3">
		<div class="flex min-w-0 flex-col gap-1">
			<span class="text-xs text-muted-foreground">{m.meta_axis_label()}</span>
			<Tabs
				tabs={dimensionTabs}
				active={dimension}
				onChange={(id) => setParam('dimension', id === DEFAULT_META_DIMENSION ? null : id)}
			/>
		</div>

		<div class="flex flex-wrap items-end justify-between gap-3">
			<div class="flex min-w-0 flex-col gap-1">
				<span class="text-xs text-muted-foreground">{m.meta_population_label()}</span>
				<Tabs
					tabs={populationTabs}
					active={population}
					onChange={(id) => setPopulation(id as MetaPopulation)}
				/>
			</div>

			<!-- Two buttons rather than a third strip of tabs: this one changes how
				 the same rows are drawn, not which rows they are. -->
			<div class="flex flex-wrap items-center gap-2">
				<!-- The columns, on the widths that have a table. On a phone the rows
					 are cards with every figure labelled, so there is nothing to choose
					 between. -->
				{#if view === 'table'}
					<span class="hidden items-center gap-1.5 sm:flex">
						<span class="text-xs text-muted-foreground">{m.meta_columns()}</span>
						{#each COLUMN_KEYS as key (key)}
							<button
								type="button"
								class="rounded-md border px-2 py-1 text-xs transition-colors {columns.includes(key)
									? 'border-primary bg-primary/10'
									: 'border-border text-muted-foreground hover:bg-muted'}"
								aria-pressed={columns.includes(key)}
								onclick={() => toggleColumn(key)}
							>
								{COLUMN_LABELS[key]()}
							</button>
						{/each}
					</span>
				{/if}
				<Button
					variant={view === 'table' ? 'primary' : 'outline'}
					size="sm"
					onclick={() => setParam('view', null)}
				>
					{#snippet leadingIcon()}
						<TableIcon class="size-4" aria-hidden="true" />
					{/snippet}
					{m.meta_view_table()}
				</Button>
				<Button
					variant={view === 'chart' ? 'primary' : 'outline'}
					size="sm"
					onclick={() => setParam('view', 'chart')}
				>
					{#snippet leadingIcon()}
						<ChartBar class="size-4" aria-hidden="true" />
					{/snippet}
					{m.meta_view_chart()}
				</Button>
				<Button
					variant={view === 'plot' ? 'primary' : 'outline'}
					size="sm"
					onclick={() => setParam('view', 'plot')}
				>
					{#snippet leadingIcon()}
						<ScatterChart class="size-4" aria-hidden="true" />
					{/snippet}
					{m.meta_view_plot()}
				</Button>
			</div>
		</div>
	</div>

	<!-- What the three percentages actually count, in a line above the table.
		 Two of them are shrunk and one is only measured at part of the field, and
		 a column heading has no room to say either - which is how "Top 8 %" came
		 to be read as "of the events it played, this many were won". -->
	<p class="-mt-2 text-xs text-muted-foreground">{m.meta_columns_hint()}</p>

	<MethodLinks
		topics={[
			{ topic: 'win', label: m.meta_win_rate() },
			{ topic: 'share', label: m.meta_share() },
			{ topic: 'conversion', label: m.meta_conversion() },
			{ topic: 'relevance', label: m.meta_relevance() },
			{ topic: 'sample', label: m.method_topic_sample() }
		]}
	/>

	{#if fallback}
		<EmptyScopeNotice showing={fallback} onkeep={keepFallback} />
	{/if}

	<BiasNotice cut={placementCut} />

	<!-- One question about the whole field, above the three hundred rows that
		 cannot answer it: each archetype is too small a slice to show that the
		 room is playing something that is not winning. -->
	<MetaSplit q={query.param} />

	<!-- What the table was computed from, before the table: a ranking over the
		 events that published their standings is not a ranking over the events
		 that happened, and only one of those two is what a reader assumes. -->
	<CoverageNote q={query.param} />

	<!-- The cards and the bars have no column headers to click, so the orders they
		 would have offered are buttons instead. On the table it is the phone's
		 control alone; in the chart it is everybody's, because a chart has no
		 headings at any width. -->
	<div
		class="flex flex-col gap-2 {view === 'chart' ? '' : 'sm:hidden'}"
		class:hidden={view === 'plot'}
	>
		<span class="text-xs text-muted-foreground">{m.meta_sort_by()}</span>
		<div class="flex flex-wrap gap-2">
			{#each SORTS as option (option.field)}
				<Button
					variant={activeSort === option.field ? 'primary' : 'outline'}
					size="sm"
					onclick={() => query.toggleSort(option.field)}
				>
					{option.label}
				</Button>
			{/each}
		</div>
	</div>

	<!-- Find a deck's place without scrolling the whole ranking: the rows narrow
		 as one types, and the number beside each is still its rank in the table. -->
	{#if view === 'table' && rows.length > 0}
		<div class="flex flex-col gap-1">
			<div class="w-full max-w-sm">
				<Input
					type="search"
					bind:value={deckSearch}
					placeholder={m.meta_find_placeholder()}
					aria-label={m.meta_find_label()}
				/>
			</div>
			{#if deckSearch.trim()}
				<span class="text-xs text-muted-foreground">
					{shown.length === 0
						? m.meta_find_none({ search: deckSearch.trim() })
						: m.meta_find_count({ count: shown.length })}
				</span>
			{/if}
		</div>
	{/if}

	{#if view === 'chart'}
		<!-- One drawing for both screens: bars are the view that already works at
			 390px, so there is no second markup for the phone here. -->
		<MetaBars {rows} {loading} href={deckHref} />
	{:else if view === 'plot'}
		<!-- In relevance order whatever the table was sorted by: the plot shows
			 the decks that matter, not the top of the last column clicked. -->
		<MetaPlot rows={decks} {loading} href={deckHref} />
	{:else}
		<div class="flex flex-col gap-2 sm:hidden">
			{#if loading}
				<!-- Shaped like the cards it stands in for, so the list does not jump
				 when they land. -->
				{#each { length: 6 }, index (index)}
					<div class="flex flex-col gap-3 rounded-lg border border-border bg-card p-3">
						<div class="flex items-center gap-3">
							<Skeleton class="h-14 w-21 shrink-0" rounded="md" />
							<div class="flex min-w-0 flex-1 flex-col gap-1.5">
								<Skeleton class="h-3.5 w-2/3" />
								<Skeleton class="h-3 w-1/2" />
							</div>
						</div>
						<div class="grid grid-cols-12 gap-2 border-t border-border pt-2">
							{#each { length: 5 }, cell (cell)}
								<Skeleton class="h-6 w-full {cell < 3 ? 'col-span-4' : 'col-span-6'}" />
							{/each}
						</div>
					</div>
				{/each}
			{:else if loadError}
				<p class="rounded-lg border border-border p-4 text-sm text-destructive">
					{m.common_error_loading()}
				</p>
			{:else if rows.length === 0}
				<div
					class="flex flex-wrap items-center gap-2 rounded-lg border border-border p-4 text-sm text-muted-foreground"
				>
					{clearFilters ? m.common_no_results_filtered() : m.common_no_results()}
					{#if clearFilters}
						<Button variant="outline" size="sm" onclick={clearFilters.onclick}>
							{clearFilters.label}
						</Button>
					{/if}
				</div>
			{:else}
				{#each cards as deck (deck.label)}
					{@render deckCard(deck, rankOf(deck))}
				{/each}
				<p class="pt-1 text-center text-xs text-muted-foreground tabular-nums">
					{m.common_showing({ shown: cards.length, total: shown.length })}
				</p>
				{#if cards.length < shown.length}
					<div use:reveal.sentinel={() => shown.length} class="h-10"></div>
				{/if}
			{/if}
		</div>

		<div class="hidden sm:block">
			<Table
				columns={[
					{ key: 'rank', header: m.meta_rank(), cell: rankCell },
					{ key: 'deck', header: m.meta_deck(), cell: deckCell, sortField: 'deck' },
					...ALL_COLUMNS.filter((column) => columns.includes(column.key as ColumnKey))
				]}
				rows={shown}
				rowKey={(deck) => deck.label}
				{loading}
				error={loadError}
				sort={query.sort}
				onSort={(field) => query.toggleSort(field)}
				emptyAction={clearFilters}
				fit
			/>
		</div>
	{/if}
</div>
