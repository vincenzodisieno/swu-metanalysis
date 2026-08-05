<script lang="ts">
	import { get } from 'svelte/store';
	import { createVirtualizer } from '@tanstack/svelte-virtual';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import type { Registry } from '$api-registry/schema';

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

	let report = $state<Report | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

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
		api
			.request('meta.meta.matchups', {})
			.safe()
			.then(([result, error]) => {
				loading = false;
				if (error) {
					loadError = true;
					return;
				}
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

	/** Bare "6-1-4" says nothing about which number is which. */
	function record(entry: { wins: number; draws: number; losses: number }): string {
		return entry.draws === 0
			? m.matchups_record_no_draws({ wins: entry.wins, losses: entry.losses })
			: m.matchups_record({ wins: entry.wins, draws: entry.draws, losses: entry.losses });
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
	<div class="relative flex sm:hidden" title="{archetype.leader} / {archetype.base}">
		<CardImage name={archetype.leader} type="Leader" class="h-10 w-14 shrink-0 bg-muted" />
		<span
			class="absolute right-0.5 bottom-0.5 h-2 w-2 rounded-full ring-1 ring-background {aspectDot(
				archetype.aspect
			)}"
		></span>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">{m.matchups_title()}</h1>
		<p class="text-sm text-muted-foreground">{m.matchups_subtitle()}</p>
	</div>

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
			class="max-h-[75vh] overflow-auto rounded-lg border border-border text-sm"
			role="grid"
			aria-rowcount={report.archetypes.length + 1}
			aria-colcount={report.archetypes.length + 2}
		>
			<div class="flex flex-col" role="rowgroup">
				<!-- Header row: a plain (non-positioned) flex row that scrolls
					 horizontally like any other row - each cell is sticky on its own
					 instead. A left-sticky cell nested inside a top-sticky parent that
					 itself scrolls horizontally has its stick range bounded by that
					 parent's box, which is sliding away underneath it: past a small
					 scroll distance there is no box left to stick within, and the
					 corner cell falls behind instead of staying pinned. -->
				<div class="flex border-b border-border text-muted-foreground" role="row">
					<div
						class="sticky top-0 left-0 z-20 flex w-20 shrink-0 items-center border-r border-border bg-muted px-2 py-2 font-medium sm:w-56"
						role="columnheader"
					>
						{m.matchups_deck()}
					</div>
					<div
						class="sticky top-0 z-10 flex shrink-0 items-center justify-end border-r border-border bg-muted px-2 py-2 font-medium"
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
							class="sticky top-0 z-10 flex shrink-0 flex-col items-center justify-center gap-1 border-r border-border bg-muted px-1 py-2 last:border-r-0"
							style="width: {vcol.size}px"
							title="{archetype.leader} / {archetype.base}"
							role="columnheader"
						>
							<CardImage name={archetype.leader} type="Leader" class="h-10 w-14 bg-muted" />
							<span class="h-2 w-2 rounded-full {aspectDot(archetype.aspect)}"></span>
							<span class="max-w-14 truncate text-[0.6rem] leading-tight">{archetype.base}</span>
						</div>
					{/each}
					{#if colRightPad > 0}
						<div style="width: {colRightPad}px" class="shrink-0"></div>
					{/if}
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
							class="sticky left-0 z-10 flex w-20 shrink-0 items-center border-r border-border bg-background px-2 py-2 sm:w-56"
							role="rowheader"
						>
							{@render leaderCell(row)}
						</div>
						<div
							class="flex shrink-0 flex-col items-end justify-center border-r border-border/60 px-2 py-2"
							style="width: {OVERALL_WIDTH}px"
							role="gridcell"
						>
							<span class="tabular-nums {cellClass(row.winPercentage, row.matches)}">
								{row.winPercentage.toFixed(0)}%
							</span>
							<div class="text-[0.65rem] whitespace-nowrap text-muted-foreground tabular-nums">
								{record(row)}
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
									<div class="text-[0.65rem] whitespace-nowrap text-muted-foreground tabular-nums">
										{record(cell)}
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
