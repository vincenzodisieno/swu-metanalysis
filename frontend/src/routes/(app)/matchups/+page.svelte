<script lang="ts">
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

	let report = $state<Report | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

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

	/** Cells arrive as a sparse list; the grid wants random access. */
	const byPair = $derived.by(() => {
		const map: Record<string, Report['cells'][number]> = {};
		for (const cell of report?.cells ?? []) map[`${cell.player}:${cell.opponent}`] = cell;
		return map;
	});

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

		<!-- The matrix is wider and taller than any screen, so it scrolls in its
			 own box with the deck column and the header row pinned; the page
			 itself never scrolls sideways. Rows opt into content-visibility so a
			 200 by 200 grid only lays out what is actually on screen. -->
		<div class="max-h-[75vh] overflow-auto rounded-lg border border-border">
			<table class="text-left text-sm">
				<thead class="text-muted-foreground">
					<tr>
						<th
							class="sticky top-0 left-0 z-20 border-r border-b border-border bg-muted px-3 py-2 font-medium"
						>
							{m.matchups_deck()}
						</th>
						<th
							class="sticky top-0 z-10 border-r border-b border-border bg-muted px-2 py-2 text-right font-medium"
						>
							{m.matchups_overall()}
						</th>
						{#each report.archetypes as archetype, i (i)}
							<th
								class="sticky top-0 z-10 border-r border-b border-border bg-muted px-1 py-2 last:border-r-0"
								title="{archetype.leader} / {archetype.base}"
							>
								<div class="flex flex-col items-center gap-1">
									<CardImage name={archetype.leader} type="Leader" class="h-10 w-14 bg-muted" />
									<span class="h-2 w-2 rounded-full {aspectDot(archetype.aspect)}"></span>
								</div>
							</th>
						{/each}
					</tr>
				</thead>
				<tbody class="divide-y divide-border">
					{#each report.archetypes as row, i (i)}
						<tr
							class="[contain-intrinsic-size:auto_3.5rem] [content-visibility:auto] hover:bg-accent/40"
						>
							<th
								class="sticky left-0 z-10 border-r border-border bg-background px-3 py-2 text-left font-normal"
								scope="row"
							>
								<div class="flex items-center gap-2">
									<CardImage name={row.leader} type="Leader" class="h-10 w-14 shrink-0 bg-muted" />
									<div class="flex min-w-0 flex-col leading-tight">
										<span class="max-w-44 truncate" title={row.leader}>{row.leader}</span>
										<span class="flex items-center gap-1.5 text-xs text-muted-foreground">
											<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(row.aspect)}"></span>
											<span class="max-w-36 truncate">{row.base}</span>
										</span>
									</div>
								</div>
							</th>
							<td class="border-r border-border px-2 py-2 text-right">
								<span class="tabular-nums {cellClass(row.winPercentage, row.matches)}">
									{row.winPercentage.toFixed(0)}%
								</span>
								<div class="text-[0.65rem] whitespace-nowrap text-muted-foreground tabular-nums">
									{record(row)}
								</div>
							</td>
							{#each report.archetypes, j (j)}
								{@const cell = byPair[`${i}:${j}`]}
								<td
									class="border-r border-border/60 px-1 py-2 text-center last:border-r-0 {i === j
										? 'bg-muted/40'
										: ''}"
									title={cell ? m.matchups_cell_detail({ matches: cell.matches }) : undefined}
								>
									{#if !cell}
										<span class="text-muted-foreground">&mdash;</span>
									{:else if i === j}
										<span class="text-xs text-muted-foreground">{m.matchups_mirror()}</span>
									{:else}
										<span class="tabular-nums {cellClass(cell.winPercentage, cell.matches)}">
											{cell.winPercentage.toFixed(0)}%
										</span>
										<div
											class="text-[0.65rem] whitespace-nowrap text-muted-foreground tabular-nums"
										>
											{record(cell)}
										</div>
									{/if}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<Card><p class="text-sm text-muted-foreground">{m.common_no_results()}</p></Card>
	{/if}
</div>
