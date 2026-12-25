<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import { m } from '$lib/paraglide/messages';
	import { leaderParts } from '$lib/archetype';
	import { aspectDot, aspectSurface } from '$lib/aspects';
	import {
		DIMENSION_LABELS,
		groupName,
		metricStyle,
		metricText,
		sampleOf,
		type ExploreColumn,
		type ExploreFigures,
		type ExploreReport,
		type ExploreRow
	} from '$lib/explore';
	import { fitViewport } from '$lib/viewport.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import type { ExploreDimension, ExploreMetric } from '$shared/explore';
	import type { ListFilter } from '$shared/list_query';
	import GroupName from './GroupName.svelte';

	/**
	 * Two dimensions and one figure, tinted.
	 *
	 * The rows can be put in the order of any column, which is how "the best deck in big
	 * rooms" is read off the same grid as "the best deck".
	 */
	interface Props {
		report: ExploreReport;
		rowDimension: ExploreDimension;
		columnDimension: ExploreDimension;
		metric: ExploreMetric;
		onnarrow: (filters: ListFilter[]) => void;
	}

	let { report, rowDimension, columnDimension, metric, onnarrow }: Props = $props();

	/** The column whose figures order the rows, null for the order they came in. */
	let sortedBy = $state<string | null>(null);
	const sortedIndex = $derived(report.columns.findIndex((column) => column.key === sortedBy));

	const rows = $derived.by(() => {
		if (sortedIndex < 0) return report.rows;
		const valueOf = (row: ExploreRow) => row.cells[sortedIndex]?.[metric] ?? -Infinity;
		return [...report.rows].sort((a, b) => valueOf(b) - valueOf(a));
	});

	const peak = $derived(
		Math.max(0, ...report.rows.flatMap((row) => row.cells.map((cell) => cell?.[metric] ?? 0)))
	);

	const isDeck = (column: ExploreColumn) => column.leader !== '' || column.base !== '';
	const deckTitle = (column: ExploreColumn) =>
		column.leader ? leaderParts(column.leader).character : column.base;

	const detail = (row: ExploreRow, column: ExploreColumn, cell: ExploreFigures) =>
		m.explore_cell({
			row: groupName(rowDimension, row),
			column: groupName(columnDimension, column),
			win: metricText('winPercentage', cell.winPercentage),
			raw: metricText('rawWinPercentage', cell.rawWinPercentage),
			matches: metricText('matches', cell.matches),
			entries: metricText('entries', cell.entries)
		});

	const headClass =
		'sticky top-0 z-20 border-b border-border bg-card align-bottom text-[0.8125rem] font-medium text-muted-foreground';
</script>

{#snippet columnName(column: ExploreColumn)}
	{#if isDeck(column)}
		<span class="relative size-8 overflow-hidden rounded-[5px]">
			<CardImage
				name={column.leader || column.base}
				type={column.leader ? 'Leader' : 'Base'}
				shape="face"
				tint={aspectSurface(column.aspect)}
				class="size-full rounded-none"
				alt=""
			/>
			<span class="absolute inset-x-0 bottom-0 h-[3px] {aspectDot(column.aspect)}"></span>
		</span>
		<span
			class="line-clamp-2 w-full font-display text-xs leading-[0.95rem] break-words text-foreground"
		>
			{deckTitle(column)}
		</span>
		{#if column.leader && column.base}
			<span class="w-full truncate text-[0.6875rem]">{column.base}</span>
		{/if}
	{:else}
		{#if columnDimension === 'country'}
			<CountryFlag country={column.label} />
		{/if}
		<span class="line-clamp-3 w-full text-xs leading-4 break-words text-foreground">
			{groupName(columnDimension, column)}
		</span>
	{/if}
{/snippet}

{#snippet value(figures: ExploreFigures)}
	{@const sample = sampleOf(metric, figures)}
	<span class="block leading-4.5 font-semibold">{metricText(metric, figures[metric])}</span>
	{#if sample}
		<span class="block text-[0.6875rem] leading-3 text-foreground/65">{sample}</span>
	{/if}
{/snippet}

<div
	class="scrollbar-visible overflow-auto rounded-lg border border-border bg-card"
	use:fitViewport={{ min: 360 }}
>
	<table class="w-full border-separate border-spacing-0 text-sm">
		<thead>
			<tr>
				<th class="{headClass} left-0 z-30 border-r px-3 pb-2 text-left">
					{DIMENSION_LABELS[rowDimension]()}
				</th>
				<th class="{headClass} border-r px-1 pb-1.5">
					<button
						type="button"
						class="inline-flex min-h-9 w-full items-end justify-center gap-0.5 hover:text-foreground {sortedIndex <
						0
							? 'text-foreground'
							: ''}"
						onclick={() => (sortedBy = null)}
					>
						{m.explore_total()}
					</button>
				</th>
				{#each report.columns as column (column.key)}
					{@const sorted = column.key === sortedBy}
					<th class="{headClass} px-0.5 pt-2 pb-1.5" aria-sort={sorted ? 'descending' : undefined}>
						<button
							type="button"
							class="mx-auto flex w-18 flex-col items-center gap-1 rounded-md px-0.5 py-1 text-center hover:bg-accent"
							title={m.explore_sort_column({ column: groupName(columnDimension, column) })}
							onclick={() => (sortedBy = sorted ? null : column.key)}
						>
							{@render columnName(column)}
							<ArrowDown
								class="size-3 {sorted ? 'text-foreground' : 'opacity-0'}"
								aria-hidden="true"
							/>
						</button>
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row.key)}
				<tr>
					<th
						class="sticky left-0 z-10 border-r border-b border-border/60 bg-card px-2 py-1 text-left font-normal sm:px-3"
						scope="row"
					>
						<span class="block w-36 sm:w-60">
							<GroupName dimension={rowDimension} group={row} {onnarrow} />
						</span>
					</th>
					<td class="border-r border-b border-border/60 px-2 text-center tabular-nums">
						{@render value(row)}
					</td>
					{#each report.columns as column, index (column.key)}
						{@const cell = row.cells[index]}
						{#if cell && cell[metric] !== null}
							<td
								class="h-11 min-w-16 border-b border-background text-center tabular-nums"
								style={metricStyle(metric, cell, peak)}
								title={detail(row, column, cell)}
							>
								{@render value(cell)}
							</td>
						{:else}
							<td class="border-b border-border/60 text-center text-muted-foreground/60">·</td>
						{/if}
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>
