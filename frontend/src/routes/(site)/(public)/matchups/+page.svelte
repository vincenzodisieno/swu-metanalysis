<script lang="ts">
	import CsvButton from '$lib/components/common/CsvButton.svelte';
	import type { CsvColumn } from '$lib/csv';
	import { deckLabel } from '$lib/utils';
	import { get } from 'svelte/store';
	import { createVirtualizer } from '@tanstack/svelte-virtual';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import { createCompact, fitViewport } from '$lib/viewport.svelte';
	import { confidenceFloor, WEAK_CLASS } from '$lib/confidence';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import BiasNotice from '$lib/components/common/BiasNotice.svelte';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import MethodLinks from '$lib/components/common/MethodLinks.svelte';
	import TimeWindows from '$lib/components/common/TimeWindows.svelte';
	import { PLACEMENT_FIELD } from '$shared/list_query';
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Tabs from '$lib/components/common/Tabs.svelte';
	import {
		DEFAULT_META_DIMENSION,
		isMetaDimension,
		META_DIMENSIONS,
		type MetaDimension
	} from '$shared/meta';
	import { deckFilters, createScopedListQuery } from '$lib/facets.svelte';
	import { createServerSeed } from '$lib/ssr';
	import type { PageProps } from './$types';

	type Report = Registry['meta.meta.matchups']['types']['response']['data'];

	/**
	 * Under the threshold a cell is shown but never coloured. A 2-0 against one
	 * deck is not a favourable matchup, and a matrix that paints it green
	 * invites exactly that reading.
	 */
	const ABSOLUTE_FLOOR = 5;
	const EDGE = 3;

	/**
	 * The size of a cell, and with it how much of the matrix is mounted.
	 *
	 * A meta this size (300+ archetypes) is 90000+ cells - mounting all of them
	 * is what made the page slow. Both axes are windowed instead: the browser
	 * only ever holds the rows and columns actually on screen, swapped as the
	 * matrix scrolls, the same idea as the players/tournaments infinite tables
	 * but in two dimensions instead of one.
	 *
	 * Two sets of measurements, because a cell that is legible on a laptop is a
	 * postage stamp on a phone.
	 *
	 * On the narrow side the grid gives up a column of visible width - the deck
	 * column loses its names, the overall column narrows - and spends all of it
	 * on the cells: a bigger figure, and the record on one line under it rather
	 * than three. The reader still scrolls sideways either way; what changes is
	 * whether the number they scroll to can be read at arm's length.
	 */
	const DESKTOP_GRID = { row: 70, col: 76, overall: 92, header: 94 };
	const COMPACT_GRID = { row: 88, col: 92, overall: 68, header: 96 };

	let { data }: PageProps = $props();

	/* Seeded from the server; see the meta page for why the read is untracked. */
	const server = untrack(() => data);

	let report = $state<Report | null>(server.report);
	let loading = $state(server.report === null);
	let loadError = $state(false);

	const seed = createServerSeed(server.report === null ? null : server.q);

	/**
	 * A phone gets one deck's row, not the grid.
	 *
	 * The fixed deck column and the overall column take 180 of a 390px viewport,
	 * which leaves three matchup cells on screen at a time out of three hundred
	 * columns: finding a pair means scrolling in two dimensions with no headings
	 * in sight. The question behind the page - "what beats what I am playing" -
	 * is one row of it, so the reader names the deck and gets that row as a list.
	 */
	const compact = createCompact();

	const grid = $derived(compact.current ? COMPACT_GRID : DESKTOP_GRID);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters(query));

	let scrollEl = $state<HTMLDivElement>();

	const rowVirtualizerStore = createVirtualizer<HTMLDivElement, HTMLDivElement>({
		count: 0,
		getScrollElement: () => scrollEl ?? null,
		estimateSize: () => DESKTOP_GRID.row,
		overscan: 6
	});

	const colVirtualizerStore = createVirtualizer<HTMLDivElement, HTMLDivElement>({
		horizontal: true,
		count: 0,
		getScrollElement: () => scrollEl ?? null,
		estimateSize: () => DESKTOP_GRID.col,
		overscan: 6
	});

	$effect(() => {
		const count = report?.archetypes.length ?? 0;
		const { row, col } = grid;
		/* Read so the effect runs again when the box appears: the grid only exists
		   once there is something to draw in it, so on a matrix whose data arrives
		   after the page - anything but the axis the server answered for - the
		   virtualizer was configured while its scroll element was still null. */
		void scrollEl;
		get(rowVirtualizerStore).setOptions({
			count,
			getScrollElement: () => scrollEl ?? null,
			estimateSize: () => row,
			overscan: 6
		});
		get(colVirtualizerStore).setOptions({
			horizontal: true,
			count,
			getScrollElement: () => scrollEl ?? null,
			estimateSize: () => col,
			overscan: 6
		});

		/*
		 * Re-measured, not only re-optioned.
		 *
		 * Setting the count does not on its own tell the virtualizer to work out
		 * which rows are now visible, so a matrix whose data arrived after mount
		 * stayed empty: the page had five archetypes and drew none of them. It
		 * never showed while the standings' axis was the only one, because the
		 * server's answer was already in hand before these were created.
		 */
		get(rowVirtualizerStore).measure();
		get(colVirtualizerStore).measure();
	});

	$effect(() => {
		const axis = dimension;
		cardArtState.load();
		if (!ready) return;
		// Skipped while the server's answer still stands; see createServerSeed -
		// which answered for the default axis and for no other.
		if (axis === DEFAULT_META_DIMENSION && seed.covers(query.param)) return;
		loading = true;
		api
			.request('meta.meta.matchups', { query: { q: query.param, dimension } })
			.safe()
			.then(([result, error]) => {
				loading = false;
				if (error) {
					loadError = true;
					return;
				}
				loadError = false;
				report = result.data;
			});
	});

	/**
	 * The matrix as a file, one row per pair that met: a grid of percentages is
	 * for reading, a long table is for a spreadsheet, and the count of matches
	 * behind each rate travels with it.
	 */
	type CsvRow = {
		player: Report['archetypes'][number];
		opponent: Report['archetypes'][number];
		cell: Report['cells'][number];
	};
	const csvRows = $derived(
		(report?.cells ?? []).flatMap((cell): CsvRow[] => {
			const player = report?.archetypes[cell.player];
			const opponent = report?.archetypes[cell.opponent];
			return player && opponent ? [{ player, opponent, cell }] : [];
		})
	);
	const CSV_COLUMNS: CsvColumn<CsvRow>[] = [
		{ label: m.csv_leader(), value: (row) => row.player.leader },
		{ label: m.csv_base(), value: (row) => row.player.base },
		{ label: m.csv_opponent_leader(), value: (row) => row.opponent.leader },
		{ label: m.csv_opponent_base(), value: (row) => row.opponent.base },
		{ label: m.csv_matches(), value: (row) => row.cell.matches },
		{ label: m.csv_wins(), value: (row) => row.cell.wins },
		{ label: m.csv_losses(), value: (row) => row.cell.losses },
		{ label: m.csv_draws(), value: (row) => row.cell.draws },
		{ label: m.csv_win(), value: (row) => row.cell.winPercentage },
		{ label: m.csv_games(), value: (row) => row.cell.games },
		{ label: m.csv_games_win(), value: (row) => row.cell.gameWinPercentage }
	];

	/** Cells arrive as a sparse list; the grid wants random access by index pair. */
	const byPair = $derived.by(() => {
		const map: Record<string, Report['cells'][number]> = {};
		for (const cell of report?.cells ?? []) map[`${cell.player}:${cell.opponent}`] = cell;
		return map;
	});

	// The unrendered space before/after the visible window, on both axes -
	// a spacer the size of everything scrolled past keeps the scrollbar and
	// scroll position correct without those rows/columns actually existing.
	const rowItems = $derived($rowVirtualizerStore.getVirtualItems());
	const colItems = $derived($colVirtualizerStore.getVirtualItems());
	const colLeftPad = $derived(colItems[0]?.start ?? 0);
	const colRightPad = $derived($colVirtualizerStore.getTotalSize() - (colItems.at(-1)?.end ?? 0));
	const rowTopPad = $derived(rowItems[0]?.start ?? 0);
	const rowBottomPad = $derived($rowVirtualizerStore.getTotalSize() - (rowItems.at(-1)?.end ?? 0));

	/*
	 * How much data the matrix wants before it paints a cell; see
	 * confidenceFloor for why it is read off the scope rather than picked.
	 *
	 * One threshold for the whole matrix, never one per row: the two halves are
	 * the same matchups read from either side, so a per-row bar would colour
	 * a pair in one direction and grey it out in the other.
	 */
	const minMatches = $derived(
		confidenceFloor(
			(report?.archetypes ?? []).map((archetype) => archetype.matches),
			ABSOLUTE_FLOOR
		)
	);

	/** Wherever an archetype is named, it is a way into the page that ranks it -
	 *  and an axis that names only half of one opens nothing. */
	function archetypeHref(deck: { leader: string; base: string }): string | null {
		return deck.leader && deck.base ? archetypePath(deck.leader, deck.base) : null;
	}

	/**
	 * The same two settings the standings carry, for the same reason: at what
	 * grain the matrix is grouped, and in the address so a view can be sent.
	 *
	 * The matrix by aspect is four rows by four columns and fits a screen, which
	 * is the one shape of this page a beginner can read - the archetype matrix is
	 * three hundred squared and has to be searched.
	 */
	const dimension = $derived.by(() => {
		const value = page.url.searchParams.get('dimension') ?? '';
		return isMetaDimension(value) ? value : DEFAULT_META_DIMENSION;
	});

	/**
	 * What a cell counts, and how it says it.
	 *
	 * Four readings of the same rows: matches or games, as a rate or as a record.
	 * A match is won by whoever took more games, so the two units disagree on
	 * purpose - a deck that wins its matches 2-1 and loses them 0-2 is above even
	 * on matches and below it on games, and which of those somebody wants depends
	 * on what they are deciding.
	 */
	const unit = $derived(page.url.searchParams.get('unit') === 'game' ? 'game' : 'match');
	const shape = $derived(page.url.searchParams.get('shape') === 'record' ? 'record' : 'percent');

	function setParam(name: string, value: string | null) {
		// Built from the address bar, not from `page.url`: the filters are written
		// with replaceState, which produces no navigation. See bindQueryToUrl.
		const url = new URL(window.location.href);
		if (value === null) url.searchParams.delete(name);
		else url.searchParams.set(name, value);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with one search param changed, not a route to resolve
		goto(url, { keepFocus: true, noScroll: true });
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

	type Counts = {
		matches: number;
		wins: number;
		losses: number;
		draws: number;
		winPercentage: number;
		games: number;
		gameWins: number;
		gameLosses: number;
		gameDraws: number;
		gameWinPercentage: number;
	};

	/** The four numbers of whichever unit is on show. */
	const counted = (entry: Counts) =>
		unit === 'game'
			? {
					total: entry.games,
					wins: entry.gameWins,
					losses: entry.gameLosses,
					draws: entry.gameDraws,
					percentage: entry.gameWinPercentage
				}
			: {
					total: entry.matches,
					wins: entry.wins,
					losses: entry.losses,
					draws: entry.draws,
					percentage: entry.winPercentage
				};

	/** What a cell leads with, and what it says underneath. */
	const headline = (entry: Counts) => {
		const shown = counted(entry);
		return shape === 'record' ? record(shown).join(' ') : `${shown.percentage.toFixed(0)}%`;
	};

	/* Greyed on the match count whichever unit is on show: the floor is about how
	   much evidence a cell rests on, and one match is one match whether it was
	   decided in two games or three. */
	function cellClass(winPercentage: number, matches: number): string {
		if (matches < minMatches) return WEAK_CLASS;
		if (winPercentage >= 50 + EDGE) return 'text-success font-medium';
		if (winPercentage <= 50 - EDGE) return 'text-destructive font-medium';
		return 'text-foreground';
	}

	/**
	 * ...but the grid stays reachable, because sometimes the question is not
	 * about one deck. Two buttons rather than a silent breakpoint: the list is
	 * what a phone opens on, the grid is one tap away and scrolls in two
	 * directions as it always did.
	 */
	let mobileView = $state<'list' | 'grid'>('list');

	const asList = $derived(compact.current && mobileView === 'list');

	/** The ceiling on placement in force, for the warning that goes with it. */
	const placementCut = $derived.by(() => {
		const value = query.valueOf(PLACEMENT_FIELD);
		const cut = Number(Array.isArray(value) ? value[0] : value);
		return Number.isFinite(cut) && cut > 0 ? cut : null;
	});

	let picked = $state<{ index: number; label: string }[]>([]);

	const archetypeOptions = $derived(
		(report?.archetypes ?? []).map((archetype, index) => ({
			index,
			label: deckLabel(archetype.leader, archetype.base)
		}))
	);

	// Cleared when the scope changes: the indexes are positions in the report
	// that was just replaced, so keeping one would point at a different deck.
	$effect(() => {
		void report;
		picked = [];
	});

	const pickedIndex = $derived(picked[0]?.index ?? null);

	const pickedRow = $derived(pickedIndex === null ? null : report?.archetypes[pickedIndex]);

	/** Read matchups first, then the thin ones, the same order the deck page uses. */
	const pickedMatchups = $derived.by(() => {
		if (pickedIndex === null || !report) return [];
		return report.archetypes
			.map((archetype, index) => ({ archetype, cell: byPair[`${pickedIndex}:${index}`] }))
			.filter((row) => row.cell !== undefined && row.archetype !== pickedRow)
			.sort((a, b) => {
				const aThin = a.cell.matches < minMatches;
				const bThin = b.cell.matches < minMatches;
				if (aThin !== bThin) return aThin ? 1 : -1;
				return aThin
					? b.cell.matches - a.cell.matches
					: b.cell.winPercentage - a.cell.winPercentage;
			});
	});

	/**
	 * Bare "6-1-4" says nothing about which number is which. Split into one
	 * token per line rather than shown inline - "19W 4L 5D" does not fit the
	 * width of a matchup cell on one line, and wrapping mid-token ("19W 4L
	 * \n5D") reads worse than one clean line per result.
	 */
	function record(entry: { wins: number; draws: number; losses: number }): string[] {
		const text =
			entry.draws === 0
				? m.matchups_record_no_draws({ wins: entry.wins, losses: entry.losses })
				: m.matchups_record({ wins: entry.wins, draws: entry.draws, losses: entry.losses });
		return text.split(' ');
	}
</script>

<!-- One token per line on a wide screen, where a cell is 76px and "19W 4L 5D"
	 does not fit; one line on a phone, where the cell is wider and the height it
	 saves goes to the figure above it. -->
{#snippet recordLines(entry: { wins: number; draws: number; losses: number })}
	{#if compact.current}
		<div class="text-[10px] whitespace-nowrap text-muted-foreground tabular-nums">
			{record(entry).join(' ')}
		</div>
	{:else}
		<div class="text-xs text-muted-foreground tabular-nums">
			{#each record(entry) as part (part)}
				<div>{part}</div>
			{/each}
		</div>
	{/if}
{/snippet}

{#snippet leaderCell(archetype: Report['archetypes'][number])}
	<!-- Full name and base on a wide screen, where the fixed column has room;
		 down to just the art and the aspect dot on a phone, where the same
		 column pinned at full width would eat most of the viewport.

		 The row header is the deck the row is about, so it opens that deck's page:
		 the matrix says how a pair went, and the next question is always what the
		 deck is made of. -->
	<!-- eslint-disable svelte/no-navigation-without-resolve -- archetypeHref() resolves the route and appends the pair as a query string -->
	<svelte:element
		this={archetypeHref(archetype) ? 'a' : 'div'}
		href={archetypeHref(archetype)}
		class="hidden min-w-0 items-center gap-2 hover:underline sm:flex"
		title={archetype.label}
	>
		{#if archetype.leader}
			<CardImage name={archetype.leader} type="Leader" class="h-10 w-14 shrink-0 bg-muted" />
		{/if}
		<span class="flex min-w-0 flex-col leading-tight">
			<span class="max-w-36 truncate" title={archetype.leader || archetype.base}>
				{archetype.leader || archetype.base}
			</span>
			{#if archetype.leader && archetype.base}
				<span class="flex items-center gap-1.5 text-xs text-muted-foreground">
					<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(archetype.aspect)}"></span>
					<span class="max-w-28 truncate">{archetype.base}</span>
				</span>
			{/if}
		</span>
	</svelte:element>
	<!-- w-full, not width-by-content: this is a flex item of the row header, so
		 without it the block is as wide as whatever is inside it, and centring
		 the art in a box that grows with the base name moved the art a few
		 pixels right on every row whose name was long enough to truncate. -->
	<svelte:element
		this={archetypeHref(archetype) ? 'a' : 'div'}
		href={archetypeHref(archetype)}
		class="flex w-full min-w-0 flex-col items-center gap-0.5 sm:hidden"
		title={archetype.label}
	>
		{#if archetype.leader}
			<CardImage name={archetype.leader} type="Leader" class="h-10 w-14 shrink-0 bg-muted" />
		{/if}
		<span class="flex w-full min-w-0 items-center justify-center gap-1 text-xs leading-tight">
			<span class="h-1.5 w-1.5 shrink-0 rounded-full {aspectDot(archetype.aspect)}"></span>
			<span class="truncate">{archetype.base || archetype.leader}</span>
		</span>
	</svelte:element>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/snippet}

<!-- The matrix is capped at a screenful measured from the window, the same way the
	 meta table is, rather than taking whatever is left of a page pinned to one
	 screen.

	 It used to be pinned: the page was exactly one viewport tall and the matrix
	 took the remainder, which worked while there was nothing above it but the
	 filters. Every band added since - where the numbers come from, the warning
	 about what a cut does, what the scope is missing - came out of the matrix,
	 and the grid ended up 422px tall under 350px of preamble. Measured instead of
	 inherited, it is the same height as the table on the standings page whatever
	 sits above it. See fitViewport. -->
<div class="flex flex-col gap-6">
	<PageTitle title={m.matchups_title()} subtitle={m.matchups_subtitle()}>
		{#snippet actions()}
			<CsvButton filename="matchups" columns={CSV_COLUMNS} rows={csvRows} />
		{/snippet}
	</PageTitle>

	<TimeWindows {query} />

	<FilterBar {filters} {query} />

	<!-- The two settings that are not filters: at what grain the two axes are
		 grouped, and what a cell counts. Both in the address, so a reading is a
		 link. -->
	<div class="flex flex-col gap-3">
		<div class="flex min-w-0 flex-col gap-1">
			<span class="text-xs text-muted-foreground">{m.meta_axis_label()}</span>
			<Tabs
				tabs={dimensionTabs}
				active={dimension}
				onChange={(id) => setParam('dimension', id === DEFAULT_META_DIMENSION ? null : id)}
			/>
		</div>

		<div class="flex flex-wrap items-center gap-x-6 gap-y-2">
			<div class="flex items-center gap-2">
				<span class="text-xs text-muted-foreground">{m.matchups_unit_label()}</span>
				<Button
					variant={unit === 'match' ? 'primary' : 'outline'}
					size="sm"
					onclick={() => setParam('unit', null)}
				>
					{m.matchups_unit_match()}
				</Button>
				<Button
					variant={unit === 'game' ? 'primary' : 'outline'}
					size="sm"
					onclick={() => setParam('unit', 'game')}
				>
					{m.matchups_unit_game()}
				</Button>
			</div>

			<div class="flex items-center gap-2">
				<Button
					variant={shape === 'percent' ? 'primary' : 'outline'}
					size="sm"
					onclick={() => setParam('shape', null)}
				>
					{m.matchups_shape_percent()}
				</Button>
				<Button
					variant={shape === 'record' ? 'primary' : 'outline'}
					size="sm"
					onclick={() => setParam('shape', 'record')}
				>
					{m.matchups_shape_record()}
				</Button>
			</div>
		</div>
	</div>

	<MethodLinks
		topics={[
			{ topic: 'matchups', label: m.method_topic_matchups() },
			{ topic: 'win', label: m.meta_win_rate() },
			{ topic: 'sample', label: m.method_topic_sample() }
		]}
	/>

	<!-- The mirror is always in this table, so its notice always shows; the cut
		 is the reader's own doing and shows only while they are doing it. -->
	<BiasNotice cut={placementCut} mirrors />

	<CoverageNote q={query.param} />

	{#if compact.current}
		<div class="flex flex-col gap-2">
			<span class="text-xs text-muted-foreground">{m.matchups_view()}</span>
			<div class="flex gap-2">
				<Button
					variant={mobileView === 'list' ? 'primary' : 'outline'}
					size="sm"
					onclick={() => (mobileView = 'list')}
				>
					{m.matchups_view_list()}
				</Button>
				<Button
					variant={mobileView === 'grid' ? 'primary' : 'outline'}
					size="sm"
					onclick={() => (mobileView = 'grid')}
				>
					{m.matchups_view_grid()}
				</Button>
			</div>
		</div>
	{/if}

	{#if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if loading}
		<Skeleton class="h-96 w-full" rounded="md" />
	{:else if report && report.archetypes.length > 0 && asList}
		<Autocomplete
			label={m.matchups_pick_deck()}
			single
			selected={picked}
			fetcher={async (search: string) => {
				const needle = search.trim().toLowerCase();
				return needle === ''
					? archetypeOptions
					: archetypeOptions.filter((option) => option.label.toLowerCase().includes(needle));
			}}
			getId={(option: { index: number }) => option.index}
			getLabel={(option: { label: string }) => option.label}
			placeholder={m.filters_search()}
			onchange={(selected: { index: number; label: string }[]) => (picked = selected)}
		/>

		{#if !pickedRow}
			<Card><p class="text-sm text-muted-foreground">{m.matchups_pick_hint()}</p></Card>
		{:else}
			<Card>
				<div class="flex items-center justify-between gap-3">
					<!-- eslint-disable svelte/no-navigation-without-resolve -- archetypeHref() resolves the route and appends the pair as a query string -->
					<a
						href={archetypeHref(pickedRow)}
						class="flex min-w-0 items-center gap-2 hover:underline"
					>
						<CardImage name={pickedRow.leader} type="Leader" class="h-12 w-18 shrink-0 bg-muted" />
						<span class="flex min-w-0 flex-col leading-tight">
							<span class="truncate text-sm font-medium">{pickedRow.leader}</span>
							<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
								<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(pickedRow.aspect)}"></span>
								<span class="truncate">{pickedRow.base}</span>
							</span>
						</span>
					</a>
					<div class="flex shrink-0 flex-col items-end">
						<span class="text-xs text-muted-foreground">{m.matchups_overall()}</span>
						<span
							class="text-lg font-semibold tabular-nums {cellClass(
								counted(pickedRow).percentage,
								pickedRow.matches
							)}"
						>
							{headline(pickedRow)}
						</span>
					</div>
				</div>
			</Card>

			<ul class="divide-y divide-border rounded-lg border border-border">
				{#each pickedMatchups as row (`${row.archetype.leader}||${row.archetype.base}`)}
					<li class="flex items-center justify-between gap-3 p-3">
						<a
							href={archetypeHref(row.archetype)}
							class="flex min-w-0 items-center gap-2 hover:underline"
						>
							<CardImage
								name={row.archetype.leader}
								type="Leader"
								class="h-10 w-14 shrink-0 bg-muted"
							/>
							<span class="flex min-w-0 flex-col leading-tight">
								<span class="truncate text-sm">{row.archetype.leader}</span>
								<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
									<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(row.archetype.aspect)}"
									></span>
									<span class="truncate">{row.archetype.base}</span>
								</span>
							</span>
						</a>
						<div class="flex shrink-0 flex-col items-end">
							<span
								class="text-sm tabular-nums {cellClass(
									counted(row.cell).percentage,
									row.cell.matches
								)}"
							>
								{headline(row.cell)}
							</span>
							<span class="text-xs text-muted-foreground tabular-nums">
								{shape === 'record'
									? m.matchups_of_total({ total: counted(row.cell).total })
									: record(counted(row.cell)).join(' ')}
							</span>
						</div>
					</li>
				{/each}
			</ul>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/if}
	{:else if report && report.archetypes.length > 0}
		<p class="text-sm text-muted-foreground">
			{shape === 'record' ? m.matchups_hint_record() : m.matchups_hint()}
			{#if unit === 'game'}
				{m.matchups_hint_games()}
			{/if}
			<span class="tabular-nums">
				{m.matchups_archetype_count({ count: report.archetypes.length })}
			</span>
		</p>

		<!-- Only the archetypes on screen are ever mounted, in both directions -
			 the deck column and the overall column don't need windowing, they are
			 two fixed columns, but the N-by-N matchup body would otherwise mount
			 the full archetype count squared. -->
		<div
			bind:this={scrollEl}
			use:fitViewport={{ min: 320 }}
			class="min-h-0 overflow-auto rounded-lg border border-border text-sm"
			role="grid"
			aria-rowcount={report.archetypes.length + 1}
			aria-colcount={report.archetypes.length + 2}
		>
			<!-- w-max: without an explicit width this reports its formal CSS width
				 as the viewport (scrollEl's visible width), even though its rows
				 visually overflow much wider - flex items aren't clipped by
				 default. A sticky child's containing block is that formal width,
				 not the visual one, so the corner cell could only stick within
				 roughly a viewport's worth of scroll before running out of room.
				 Sizing to content gives it the true, full scrollable width. -->
			<div class="flex w-max min-w-full flex-col" role="rowgroup">
				<!-- Header row: sticky to the top of the scroll box so it has the
					 whole scrollable height as its containing block - a sticky cell
					 nested in a plain (unstickied) row only has that row's own few
					 pixels of height to stick within, which is why it fell away after
					 a trivial amount of vertical scroll. The corner cell can't nest
					 the same way for the horizontal axis, though: a left-0 sticky
					 child inside a top-0 sticky parent stops sticking horizontally
					 after a small scroll, in every browser tested, flex or grid. So
					 the real corner renders as this row's sibling instead, pulled up
					 over the row's own (blank) first slot with a negative margin -
					 sticky on both axes, nested only inside the plain rowgroup. -->
				<div
					class="sticky top-0 z-10 flex border-b border-border text-muted-foreground"
					style="height: {grid.header}px"
					role="row"
				>
					<div class="w-20 shrink-0 border-r border-border bg-muted sm:w-56"></div>
					<div
						class="flex shrink-0 items-center justify-center border-r border-border bg-muted px-2 py-2 text-center font-medium"
						style="width: {grid.overall}px"
						role="columnheader"
					>
						{m.matchups_overall()}
					</div>
					{#if colLeftPad > 0}
						<div style="width: {colLeftPad}px" class="shrink-0"></div>
					{/if}
					{#each colItems as vcol (vcol.key)}
						{@const archetype = report.archetypes[vcol.index]}
						<!-- Guarded because the two do not change together: switching axis
							 replaces a report of three hundred archetypes with one of four
							 while the virtualizer still holds the old window, and for that
							 frame the column it asks for does not exist. -->
						{#if archetype}
							<div
								class="flex shrink-0 flex-col items-center justify-center gap-1 border-r border-border bg-muted px-1 py-2 last:border-r-0"
								style="width: {vcol.size}px"
								title={archetype.label}
								role="columnheader"
							>
								{#if archetype.leader}
									<CardImage name={archetype.leader} type="Leader" class="h-10 w-14 bg-muted" />
								{/if}
								<span class="h-2 w-2 rounded-full {aspectDot(archetype.aspect)}"></span>
								<span class="line-clamp-2 max-w-16 text-center text-xs leading-tight">
									{archetype.base || archetype.leader}
								</span>
							</div>
						{/if}
					{/each}
					{#if colRightPad > 0}
						<div style="width: {colRightPad}px" class="shrink-0"></div>
					{/if}
				</div>

				<div
					class="sticky top-0 left-0 z-20 flex w-20 shrink-0 items-center border-r border-b border-border bg-muted px-2 py-2 font-medium sm:w-56"
					style="height: {grid.header}px; margin-top: -{grid.header}px"
					role="columnheader"
				>
					{m.matchups_deck()}
				</div>

				{#if rowTopPad > 0}
					<div style="height: {rowTopPad}px" class="shrink-0"></div>
				{/if}

				{#each rowItems as vrow (vrow.key)}
					{@const row = report.archetypes[vrow.index]}
					{#if row}
						<div
							class="flex shrink-0 border-b border-border hover:bg-accent/40"
							style="height: {vrow.size}px"
							role="row"
						>
							<div
								class="sticky left-0 z-10 flex w-20 shrink-0 items-center border-r border-border bg-background px-1 py-2 sm:w-56 sm:px-2"
								role="rowheader"
							>
								{@render leaderCell(row)}
							</div>
							<div
								class="flex shrink-0 flex-col items-center justify-center border-r border-border/60 px-2 py-2 text-center"
								style="width: {grid.overall}px"
								role="gridcell"
							>
								<span
									class="tabular-nums {compact.current ? 'text-base font-semibold' : ''} {cellClass(
										counted(row).percentage,
										row.matches
									)}"
								>
									{headline(row)}
								</span>
								{#if shape !== 'record'}
									{@render recordLines(counted(row))}
								{/if}
							</div>
							{#if colLeftPad > 0}
								<div style="width: {colLeftPad}px" class="shrink-0"></div>
							{/if}
							{#each colItems as vcol (vcol.key)}
								{@const cell = report.archetypes[vcol.index]
									? byPair[`${vrow.index}:${vcol.index}`]
									: undefined}
								<div
									class="flex shrink-0 flex-col items-center justify-center border-r border-border/60 px-1 py-2 text-center {vrow.index ===
									vcol.index
										? 'bg-muted/40'
										: ''}"
									style="width: {vcol.size}px"
									title={cell
										? m.matchups_cell_detail({ matches: cell.matches, games: cell.games })
										: undefined}
									role="gridcell"
								>
									{#if !cell}
										<span class="text-muted-foreground">&mdash;</span>
									{:else if vrow.index === vcol.index}
										<span class="text-xs text-muted-foreground">{m.matchups_mirror()}</span>
									{:else}
										<span
											class="tabular-nums {compact.current
												? 'text-base font-semibold'
												: ''} {cellClass(counted(cell).percentage, cell.matches)}"
										>
											{headline(cell)}
										</span>
										<!-- The record under the rate, and nothing under a record: the
										 same three numbers twice would be the whole cell. -->
										{#if shape !== 'record'}
											{@render recordLines(counted(cell))}
										{/if}
									{/if}
								</div>
							{/each}
							{#if colRightPad > 0}
								<div style="width: {colRightPad}px" class="shrink-0"></div>
							{/if}
						</div>
					{/if}
				{/each}

				{#if rowBottomPad > 0}
					<div style="height: {rowBottomPad}px" class="shrink-0"></div>
				{/if}
			</div>
		</div>
	{:else}
		<Card><p class="text-sm text-muted-foreground">{m.common_no_results()}</p></Card>
	{/if}
</div>
