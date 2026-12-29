<script lang="ts">
	import { untrack } from 'svelte';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import ChartBar from '@lucide/svelte/icons/chart-bar';
	import Columns3 from '@lucide/svelte/icons/columns-3';
	import ScatterChart from '@lucide/svelte/icons/chart-scatter';
	import Group from '@lucide/svelte/icons/group';
	import TableIcon from '@lucide/svelte/icons/table';
	import Users from '@lucide/svelte/icons/users';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { BAND_LABEL } from '$lib/bands';
	import type { CsvColumn } from '$lib/csv';
	import { deckFilters, createScopedListQuery, facetsState } from '$lib/facets.svelte';
	import { clearFiltersAction, type PeriodOption } from '$lib/list-query.svelte';
	import { createServerSeed } from '$lib/ssr';
	import BiasNotice from '$lib/components/common/BiasNotice.svelte';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import CsvButton from '$lib/components/common/CsvButton.svelte';
	import EmptyScopeNotice from '$lib/components/common/EmptyScopeNotice.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import OptionList from '$lib/components/common/OptionList.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Popover from '$lib/components/common/Popover.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import Select from '$lib/components/common/Select.svelte';
	import MetaBars from '$lib/components/meta/MetaBars.svelte';
	import MetaMap from '$lib/components/meta/MetaMap.svelte';
	import MetaSplit from '$lib/components/meta/MetaSplit.svelte';
	import MetaTable, { META_COLUMNS } from '$lib/components/meta/MetaTable.svelte';
	import { createColumnChoice } from '$lib/components/meta/column-choice.svelte';
	import { META_COLUMN_LABELS } from '$lib/components/meta/columns';
	import {
		decodeListQuery,
		encodeListQuery,
		PLACEMENT_FIELD,
		type ListSort
	} from '$shared/list_query';
	import {
		DEFAULT_META_DIMENSION,
		isMetaDimension,
		META_DIMENSIONS,
		POPULATION_CUTS,
		type MetaDimension,
		type MetaPopulation
	} from '$shared/meta';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

	let { data }: PageProps = $props();

	/*
	 * Seeded from the server, which answered the address's own question before
	 * the page was sent. Null means that answer did not arrive - the API was
	 * unreachable for a moment - and the effect below fetches it instead.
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

	const columnChoice = createColumnChoice();

	/**
	 * Two settings that are not filters: at what grain the rows are grouped, and
	 * whether the answer is a table or a drawing.
	 *
	 * In the address rather than in the stored scope: they are how one page is being
	 * read right now, and what makes a view worth sending to somebody - "look at the
	 * format by aspect" is a link or it is nothing.
	 */
	const dimension = $derived.by(() => {
		const value = page.url.searchParams.get('dimension') ?? '';
		return isMetaDimension(value) ? value : DEFAULT_META_DIMENSION;
	});

	const view = $derived.by(() => {
		const value = page.url.searchParams.get('view');
		return value === 'chart' || value === 'plot' ? value : 'table';
	});

	/** The ceiling on placement in force, for the warning that goes with it. */
	const placementCut = $derived.by(() => {
		const value = query.valueOf(PLACEMENT_FIELD);
		const cut = Number(Array.isArray(value) ? value[0] : value);
		return Number.isFinite(cut) && cut > 0 ? cut : null;
	});

	const population = $derived.by((): MetaPopulation => {
		if (placementCut === null) return 'all';
		return placementCut <= 1 ? 'winners' : 'cut';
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

	const dimensionOptions = $derived(
		META_DIMENSIONS.map((id) => ({ value: id, label: DIMENSION_LABELS[id]() }))
	);

	const populationOptions = $derived([
		{ value: 'all', label: m.meta_population_all() },
		{ value: 'cut', label: m.meta_population_cut() },
		{ value: 'winners', label: m.meta_population_winners() }
	]);

	const viewSegments = $derived([
		{ id: 'table', label: m.meta_view_table(), icon: TableIcon },
		{ id: 'chart', label: m.meta_view_chart(), icon: ChartBar },
		{ id: 'plot', label: m.meta_view_plot(), icon: ScatterChart }
	]);

	/** The orders worth offering where there are no column headers to click. */
	const sortOptions = $derived([
		{ value: 'relevance', label: m.meta_relevance() },
		{ value: 'win', label: m.meta_win_rate() },
		{ value: 'metaWin', label: m.meta_meta_win_rate() },
		{ value: 'conversion', label: m.meta_conversion() },
		{ value: 'meta', label: m.meta_share() }
	]);
	/** No order chosen is the order the API answers in; said, so the column shows it. */
	const sort = $derived<ListSort[]>(
		query.sort.length > 0 ? query.sort : [{ field: 'relevance', direction: 'desc' }]
	);
	const activeSort = $derived(sort[0].field);

	const columnOptions = $derived(
		META_COLUMNS.map((key) => ({ value: key, label: META_COLUMN_LABELS[key]() }))
	);

	const help = $derived([
		{ label: m.meta_relevance(), note: m.meta_help_relevance(), topic: 'relevance' as const },
		{ label: m.meta_win_rate(), note: m.meta_help_win(), topic: 'win' as const },
		{ label: m.meta_meta_win_rate(), note: m.meta_help_meta_win(), topic: 'relevance' as const },
		{ label: m.meta_conversion(), note: m.meta_help_conversion(), topic: 'conversion' as const },
		{ label: m.meta_share(), note: m.meta_help_share(), topic: 'share' as const },
		{ label: m.meta_help_colours_label(), note: m.meta_help_colours(), topic: 'sample' as const },
		{ label: m.deck_help_colours_label(), note: m.deck_help_colours() }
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
		conversion: (deck) => deck.conversionLift ?? -1,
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
		{ label: m.csv_games(), value: (deck) => deck.totalGames },
		{ label: m.csv_matches_win(), value: (deck) => deck.matchWinPercentage },
		{ label: m.csv_conversion_lift(), value: (deck) => deck.conversionLift },
		{ label: m.csv_conversion(), value: (deck) => deck.conversionPercentage },
		{ label: m.csv_conversion_expected(), value: (deck) => deck.expectedConversionPercentage },
		{ label: m.csv_relevance(), value: (deck) => deck.metaRelevance },
		{ label: m.csv_recent(), value: (deck) => deck.recentPercentage },
		{ label: m.csv_meta(), value: (deck) => deck.metaPercentage }
	];

	/** An axis that names only one of the two opens nothing. */
	function deckHref(deck: DeckScore): string | null {
		return deck.leader && deck.base ? archetypePath(deck.leader, deck.base) : null;
	}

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
					return;
				}
			}
		}

		loading = false;
		decks = result.data;
	}

	/** Makes the period on screen the period in the filters, and in the address. */
	function keepFallback() {
		const period = fallback;
		if (!period) return;
		query.set('date', 'between', [period.from, period.to]);
	}

	$effect(() => {
		const axis = dimension;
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

<div class="flex flex-col gap-4">
	<PageTitle title={m.meta_title()} {help} />

	<FilterBar {filters} {query} windows>
		{#snippet aside()}
			<CoverageNote q={query.param} />
		{/snippet}
	</FilterBar>

	<div class="flex flex-wrap items-center gap-2">
		<Select
			label={m.meta_axis_label()}
			icon={Group}
			showLabel={false}
			options={dimensionOptions}
			value={dimension}
			onchange={(id) => setParam('dimension', id === DEFAULT_META_DIMENSION ? null : id)}
		/>
		<Select
			label={m.meta_population_label()}
			icon={Users}
			showLabel={false}
			options={populationOptions}
			value={population}
			onchange={(id) => setPopulation(id as MetaPopulation)}
		/>
		<div class="order-last w-full sm:order-none sm:w-64">
			<Input
				type="search"
				class="bg-card sm:h-9"
				bind:value={deckSearch}
				placeholder={m.meta_find_placeholder()}
				aria-label={m.meta_find_label()}
			/>
		</div>

		<div class="flex flex-wrap items-center gap-2 sm:ml-auto">
			<!-- The phone's rows and the bars have no column headers to click, so the
				 orders those would have offered are one control instead. -->
			{#if view !== 'plot'}
				<div class={view === 'table' ? 'sm:hidden' : ''}>
					<Select
						label={m.meta_sort_by()}
						showLabel={false}
						icon={ArrowUpDown}
						options={sortOptions}
						value={activeSort}
						onchange={(field) => query.setSort([{ field, direction: 'desc' }])}
					/>
				</div>
			{/if}
			{#if view === 'table'}
				<div class="hidden sm:block">
					<Popover title={m.meta_columns()} placement="bottom-end" class="w-60">
						{#snippet trigger({ open, toggle })}
							<button
								type="button"
								class="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-sm font-medium hover:border-muted-foreground/50"
								aria-expanded={open}
								onclick={toggle}
							>
								<Columns3 class="size-4 opacity-60" aria-hidden="true" />
								{m.meta_columns()}
							</button>
						{/snippet}
						<OptionList
							multiple
							options={columnOptions}
							selected={columnChoice.current}
							onpick={(keys) => columnChoice.set(keys)}
						/>
					</Popover>
				</div>
			{/if}
			<Segmented
				label={m.meta_view_label()}
				segments={viewSegments}
				value={view}
				iconOnly
				onchange={(id) => setParam('view', id === 'table' ? null : id)}
			/>
			<div class="hidden sm:block">
				<CsvButton filename="meta" columns={CSV_COLUMNS} {rows} />
			</div>
		</div>
	</div>

	{#if fallback}
		<EmptyScopeNotice showing={fallback} onkeep={keepFallback} />
	{/if}
	<BiasNotice cut={placementCut} />

	{#if deckSearch.trim() && shown.length === 0 && rows.length > 0}
		<p class="text-sm text-muted-foreground">{m.meta_find_none({ search: deckSearch.trim() })}</p>
	{/if}

	{#if view === 'chart'}
		<MetaBars rows={shown} {loading} {sort} href={deckHref} />
	{:else if view === 'plot'}
		<!-- Every deck in scope whatever the search box holds: the map is read by
			 comparing a deck with the ones around it. -->
		<MetaMap rows={decks} {loading} href={deckHref} height={520} />
	{:else}
		<MetaTable
			rows={shown}
			all={rows}
			columns={columnChoice.current}
			{loading}
			error={loadError}
			{sort}
			onsort={(field) => query.toggleSort(field)}
			emptyAction={clearFilters}
			href={deckHref}
		/>
	{/if}

	<!-- One question about the whole field, that the three hundred rows above cannot
		 answer: each archetype is too small a slice to show that the room is playing
		 something that is not winning. -->
	<MetaSplit q={query.param} />
</div>
