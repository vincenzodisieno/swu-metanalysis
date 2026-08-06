<script lang="ts">
	import { get } from 'svelte/store';
	import { createVirtualizer } from '@tanstack/svelte-virtual';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import Download from '@lucide/svelte/icons/download';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import { datedFilename, downloadCsv, toCsv } from '$lib/csv';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import { deckFilters, createScopedListQuery } from '$lib/facets.svelte';

	type Report = Registry['meta.meta.matchups']['types']['response']['data'];

	/**
	 * Under the threshold a cell is shown but never coloured. A 2-0 against one
	 * deck is not a favourable matchup, and a matrix that paints it green
	 * invites exactly that reading.
	 */
	const ABSOLUTE_FLOOR = 5;
	const EDGE = 3;

	/**
	 * A meta this size (300+ archetypes) is 90000+ cells - mounting all of them
	 * is what made the page slow. Both axes are windowed instead: the browser
	 * only ever holds the rows and columns actually on screen, swapped as the
	 * matrix scrolls, the same idea as the players/tournaments infinite tables
	 * but in two dimensions instead of one.
	 */
	const ROW_HEIGHT = 64;
	const COL_WIDTH = 64;
	const OVERALL_WIDTH = 84;
	const HEADER_HEIGHT = 94;

	let report = $state<Report | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters());

	let scrollEl = $state<HTMLDivElement>();

	const rowVirtualizerStore = createVirtualizer<HTMLDivElement, HTMLDivElement>({
		count: 0,
		getScrollElement: () => scrollEl ?? null,
		estimateSize: () => ROW_HEIGHT,
		overscan: 6
	});

	const colVirtualizerStore = createVirtualizer<HTMLDivElement, HTMLDivElement>({
		horizontal: true,
		count: 0,
		getScrollElement: () => scrollEl ?? null,
		estimateSize: () => COL_WIDTH,
		overscan: 6
	});

	$effect(() => {
		const count = report?.archetypes.length ?? 0;
		get(rowVirtualizerStore).setOptions({
			count,
			getScrollElement: () => scrollEl ?? null,
			estimateSize: () => ROW_HEIGHT,
			overscan: 6
		});
		get(colVirtualizerStore).setOptions({
			horizontal: true,
			count,
			getScrollElement: () => scrollEl ?? null,
			estimateSize: () => COL_WIDTH,
			overscan: 6
		});
	});

	$effect(() => {
		cardArtState.load();
		if (!ready) return;
		loading = true;
		api
			.request('meta.meta.matchups', { query: { q: query.param } })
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
	 * How much data the matrix wants before it paints a cell, taken from how
	 * much data this meta has: ten matches is a whole matchup's worth of
	 * evidence in a small sample and a rounding error in a large one. sqrt of
	 * the average archetype's match count, because that is the rate at which
	 * the error on a win rate shrinks.
	 *
	 * One threshold for the whole matrix, never one per row: the two halves are
	 * the same matchups read from either side, so a per-row bar would colour
	 * a pair in one direction and grey it out in the other.
	 */
	const minMatches = $derived.by(() => {
		const archetypes = report?.archetypes ?? [];
		if (archetypes.length === 0) return ABSOLUTE_FLOOR;
		const mean = archetypes.reduce((sum, a) => sum + a.matches, 0) / archetypes.length;
		return Math.max(ABSOLUTE_FLOOR, Math.round(Math.sqrt(mean)));
	});

	function cellClass(winPercentage: number, matches: number): string {
		if (matches < minMatches) return 'text-muted-foreground';
		if (winPercentage >= 50 + EDGE) return 'text-success font-medium';
		if (winPercentage <= 50 - EDGE) return 'text-destructive font-medium';
		return 'text-foreground';
	}

	/**
	 * Bare "6-1-4" says nothing about which number is which. Split into one
	 * token per line rather than shown inline - "19W 4L 5D" does not fit the
	 * width of a matchup cell on one line, and wrapping mid-token ("19W 4L
	 * \n5D") reads worse than one clean line per result.
	 */
	/**
	 * The matrix as a grid, one row per deck and one column per opponent, so it
	 * opens in a spreadsheet the same shape it has on screen. Empty where the
	 * pair never met, rather than 0 - a matchup that was never played is not a
	 * matchup that was lost.
	 */
	function exportCsv() {
		const archetypes = report?.archetypes ?? [];
		const label = (a: Report['archetypes'][number]) => `${a.leader} / ${a.base}`;

		downloadCsv(
			datedFilename('matchups'),
			toCsv(
				[m.matchups_title(), m.meta_matches(), ...archetypes.map(label)],
				archetypes.map((archetype, row) => [
					label(archetype),
					archetype.matches,
					...archetypes.map((_, column) => byPair[`${row}:${column}`]?.winPercentage ?? null)
				])
			)
		);
	}

	function record(entry: { wins: number; draws: number; losses: number }): string[] {
		const text =
			entry.draws === 0
				? m.matchups_record_no_draws({ wins: entry.wins, losses: entry.losses })
				: m.matchups_record({ wins: entry.wins, draws: entry.draws, losses: entry.losses });
		return text.split(' ');
	}
</script>

{#snippet leaderCell(archetype: Report['archetypes'][number])}
	<!-- Full name and base on a wide screen, where the fixed column has room;
		 down to just the art and the aspect dot on a phone, where the same
		 column pinned at full width would eat most of the viewport. -->
	<div
		class="hidden min-w-0 items-center gap-2 sm:flex"
		title="{archetype.leader} / {archetype.base}"
	>
		<CardImage name={archetype.leader} type="Leader" class="h-10 w-14 shrink-0 bg-muted" />
		<div class="flex min-w-0 flex-col leading-tight">
			<span class="max-w-36 truncate" title={archetype.leader}>{archetype.leader}</span>
			<span class="flex items-center gap-1.5 text-xs text-muted-foreground">
				<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(archetype.aspect)}"></span>
				<span class="max-w-28 truncate">{archetype.base}</span>
			</span>
		</div>
	</div>
	<div
		class="flex flex-col items-center gap-0.5 sm:hidden"
		title="{archetype.leader} / {archetype.base}"
	>
		<CardImage name={archetype.leader} type="Leader" class="h-10 w-14 shrink-0 bg-muted" />
		<span class="flex min-w-0 items-center gap-1 text-[0.6rem] leading-tight">
			<span class="h-1.5 w-1.5 shrink-0 rounded-full {aspectDot(archetype.aspect)}"></span>
			<span class="max-w-16 truncate">{archetype.base}</span>
		</span>
	</div>
{/snippet}

<!-- The page is exactly as tall as the window, so the matrix below can take
	 whatever is left of it and the window itself never scrolls: 3.5rem of
	 header plus the 2rem of padding <main> carries above and below. A matrix
	 that scrolls inside a box while the page scrolls behind it means two
	 scrollbars for one axis, and the sticky headers only hold in one of them. -->
<div class="flex h-[calc(100dvh-7.5rem)] flex-col gap-6">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<PageTitle title={m.matchups_title()} subtitle={m.matchups_subtitle()} />
		<Button
			variant="outline"
			size="sm"
			onclick={exportCsv}
			disabled={!report || report.archetypes.length === 0}
		>
			{#snippet leadingIcon()}
				<Download class="size-4" aria-hidden="true" />
			{/snippet}
			{m.common_export_csv()}
		</Button>
	</div>

	<FilterBar {filters} {query} />

	{#if loadError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if loading}
		<Card><p class="text-sm text-muted-foreground">{m.common_loading()}</p></Card>
	{:else if report && report.archetypes.length > 0}
		<p class="text-sm text-muted-foreground">
			{m.matchups_hint()}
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
			class="min-h-0 flex-1 overflow-auto rounded-lg border border-border text-sm"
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
					style="height: {HEADER_HEIGHT}px"
					role="row"
				>
					<div class="w-24 shrink-0 border-r border-border bg-muted sm:w-56"></div>
					<div
						class="flex shrink-0 items-center justify-center border-r border-border bg-muted px-2 py-2 text-center font-medium"
						style="width: {OVERALL_WIDTH}px"
						role="columnheader"
					>
						{m.matchups_overall()}
					</div>
					{#if colLeftPad > 0}
						<div style="width: {colLeftPad}px" class="shrink-0"></div>
					{/if}
					{#each colItems as vcol (vcol.key)}
						{@const archetype = report.archetypes[vcol.index]}
						<div
							class="flex shrink-0 flex-col items-center justify-center gap-1 border-r border-border bg-muted px-1 py-2 last:border-r-0"
							style="width: {vcol.size}px"
							title="{archetype.leader} / {archetype.base}"
							role="columnheader"
						>
							<CardImage name={archetype.leader} type="Leader" class="h-10 w-14 bg-muted" />
							<span class="h-2 w-2 rounded-full {aspectDot(archetype.aspect)}"></span>
							<span class="line-clamp-2 max-w-14 text-center text-[0.6rem] leading-tight">
								{archetype.base}
							</span>
						</div>
					{/each}
					{#if colRightPad > 0}
						<div style="width: {colRightPad}px" class="shrink-0"></div>
					{/if}
				</div>

				<div
					class="sticky top-0 left-0 z-20 flex w-24 shrink-0 items-center border-r border-b border-border bg-muted px-2 py-2 font-medium sm:w-56"
					style="height: {HEADER_HEIGHT}px; margin-top: -{HEADER_HEIGHT}px"
					role="columnheader"
				>
					{m.matchups_deck()}
				</div>

				{#if rowTopPad > 0}
					<div style="height: {rowTopPad}px" class="shrink-0"></div>
				{/if}

				{#each rowItems as vrow (vrow.key)}
					{@const row = report.archetypes[vrow.index]}
					<div
						class="flex shrink-0 border-b border-border hover:bg-accent/40"
						style="height: {vrow.size}px"
						role="row"
					>
						<div
							class="sticky left-0 z-10 flex w-24 shrink-0 items-center border-r border-border bg-background px-2 py-2 sm:w-56"
							role="rowheader"
						>
							{@render leaderCell(row)}
						</div>
						<div
							class="flex shrink-0 flex-col items-center justify-center border-r border-border/60 px-2 py-2 text-center"
							style="width: {OVERALL_WIDTH}px"
							role="gridcell"
						>
							<span class="tabular-nums {cellClass(row.winPercentage, row.matches)}">
								{row.winPercentage.toFixed(0)}%
							</span>
							<div class="text-[0.65rem] text-muted-foreground tabular-nums">
								{#each record(row) as part (part)}
									<div>{part}</div>
								{/each}
							</div>
						</div>
						{#if colLeftPad > 0}
							<div style="width: {colLeftPad}px" class="shrink-0"></div>
						{/if}
						{#each colItems as vcol (vcol.key)}
							{@const cell = byPair[`${vrow.index}:${vcol.index}`]}
							<div
								class="flex shrink-0 flex-col items-center justify-center border-r border-border/60 px-1 py-2 text-center {vrow.index ===
								vcol.index
									? 'bg-muted/40'
									: ''}"
								style="width: {vcol.size}px"
								title={cell ? m.matchups_cell_detail({ matches: cell.matches }) : undefined}
								role="gridcell"
							>
								{#if !cell}
									<span class="text-muted-foreground">&mdash;</span>
								{:else if vrow.index === vcol.index}
									<span class="text-xs text-muted-foreground">{m.matchups_mirror()}</span>
								{:else}
									<span class="tabular-nums {cellClass(cell.winPercentage, cell.matches)}">
										{cell.winPercentage.toFixed(0)}%
									</span>
									<div class="text-[0.65rem] text-muted-foreground tabular-nums">
										{#each record(cell) as part (part)}
											<div>{part}</div>
										{/each}
									</div>
								{/if}
							</div>
						{/each}
						{#if colRightPad > 0}
							<div style="width: {colRightPad}px" class="shrink-0"></div>
						{/if}
					</div>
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
