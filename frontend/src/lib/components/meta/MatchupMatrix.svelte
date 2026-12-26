<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { archetypePath, leaderParts } from '$lib/archetype';
	import { aspectDot, aspectSurface } from '$lib/aspects';
	import { heatStyle, recordedHeatStyle } from '$lib/heat';
	import { fitViewport } from '$lib/viewport.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent } from '$lib/figures';

	type Report = Registry['meta.meta.matchups']['types']['response']['data'];
	type Deck = Report['archetypes'][number];
	type Cell = Report['cells'][number];

	export type MatrixFigure = 'expected' | 'match' | 'game';

	/**
	 * Every deck against every other, tinted.
	 *
	 * A plain table with a pinned row and column: it draws only the decks it is given,
	 * the most played ones, because a matrix of three hundred by three hundred is
	 * something to search rather than something to look at.
	 */
	interface Props {
		report: Report;
		/** Positions in the report of the decks drawn as rows; the columns are the first ones. */
		rows: number[];
		columns: number[];
		figure: MatrixFigure;
	}

	let { report, rows, columns, figure }: Props = $props();

	const byPair = $derived.by(() => {
		const map: Record<string, Cell> = {};
		for (const cell of report.cells) map[`${cell.player}:${cell.opponent}`] = cell;
		return map;
	});

	const rateOf = (cell: Cell) => {
		if (figure === 'expected') return cell.expected;
		return figure === 'match' ? cell.winPercentage : cell.gameWinPercentage;
	};
	/** The colour never argues with the figure in the cell: it is read off the same one. */
	const styleOf = (cell: Cell) =>
		figure === 'expected'
			? heatStyle(cell.expected)
			: recordedHeatStyle(rateOf(cell), cell.matches);
	const overallOf = (deck: Deck) => {
		if (figure === 'expected') return deck.shrunkWinPercentage;
		return figure === 'match' ? deck.winPercentage : deck.gameWinPercentage;
	};

	const record = (cell: { wins: number; losses: number; draws: number }) =>
		cell.draws === 0 ? `${cell.wins}-${cell.losses}` : `${cell.wins}-${cell.losses}-${cell.draws}`;

	const detail = (player: Deck, opponent: Deck, cell: Cell) =>
		m.matchups_cell_title({
			player: player.label,
			opponent: opponent.label,
			record: record(cell),
			raw: decimal(cell.winPercentage, 0),
			games: decimal(cell.gameWinPercentage, 0),
			expected: decimal(cell.expected, 0)
		});

	/** The pair under the pointer, so its two names light up at the edges. */
	let pointed = $state<{ row: number; column: number } | null>(null);

	const hrefOf = (deck: Deck) =>
		deck.leader && deck.base ? archetypePath(deck.leader, deck.base) : null;
	const shortName = (deck: Deck) => (deck.leader ? leaderParts(deck.leader).character : deck.base);
</script>

<div
	class="scrollbar-visible overflow-auto rounded-lg border border-border bg-card"
	use:fitViewport={{ min: 360 }}
>
	<table class="border-separate border-spacing-0 text-sm" onpointerleave={() => (pointed = null)}>
		<thead>
			<tr>
				<th
					class="sticky top-0 left-0 z-30 border-r border-b border-border bg-card px-3 text-left align-bottom text-[0.8125rem] font-medium text-muted-foreground"
				>
					<span class="block pb-2">{m.matchups_corner()}</span>
				</th>
				<th
					class="sticky top-0 z-20 border-r border-b border-border bg-card px-2 pb-2 align-bottom text-[0.8125rem] font-medium text-muted-foreground"
				>
					{m.matchups_overall()}
				</th>
				{#each columns as column (column)}
					{@const deck = report.archetypes[column]}
					<th
						class="sticky top-0 z-20 border-b border-border px-0.5 pt-2 pb-1.5 align-bottom font-normal {pointed?.column ===
						column
							? 'bg-accent'
							: 'bg-card'}"
						title={deck.label}
					>
						<span class="flex w-14 flex-col items-center gap-1">
							<span class="relative size-9 overflow-hidden rounded-[5px]">
								<CardImage
									name={deck.leader || deck.base}
									type={deck.leader ? 'Leader' : 'Base'}
									shape="face"
									tint={aspectSurface(deck.aspect)}
									class="size-full rounded-none"
									alt=""
								/>
								<span class="absolute inset-x-0 bottom-0 h-[3px] {aspectDot(deck.aspect)}"></span>
							</span>
							<span
								class="line-clamp-2 h-[1.9rem] w-full text-center font-display text-xs leading-[0.95rem] font-medium break-words"
							>
								{shortName(deck)}
							</span>
							{#if deck.leader && deck.base}
								<span class="w-full truncate text-center text-[0.6875rem] text-muted-foreground">
									{deck.base}
								</span>
							{/if}
						</span>
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row)}
				{@const deck = report.archetypes[row]}
				{@const href = hrefOf(deck)}
				<tr>
					<th
						class="sticky left-0 z-10 border-r border-b border-border/60 px-2 py-1 text-left font-normal sm:px-3 {pointed?.row ===
						row
							? 'bg-accent'
							: 'bg-card'}"
						scope="row"
					>
						<svelte:element
							this={href ? 'a' : 'span'}
							href={href ?? undefined}
							class="block w-28 sm:w-52 {href ? 'hover:text-primary' : ''}"
						>
							<DeckName
								leader={deck.leader}
								base={deck.base}
								aspect={deck.aspect}
								size="sm"
								subtitle={false}
							/>
						</svelte:element>
					</th>
					<td
						class="border-r border-b border-border/60 px-2 text-center tabular-nums"
						title={m.meta_match_count({ count: deck.matches })}
					>
						<span class="font-semibold">{percent(overallOf(deck), 0)}</span>
					</td>
					{#each columns as column (column)}
						{@const cell = byPair[`${row}:${column}`]}
						{#if row === column}
							<td class="border-b border-border/60 bg-muted/60 text-center text-muted-foreground">
								<span class="text-xs">{m.matchups_mirror()}</span>
							</td>
						{:else if !cell}
							<td class="border-b border-border/60 text-center text-muted-foreground/60">·</td>
						{:else}
							<td
								class="h-11 min-w-14 border-b border-background text-center tabular-nums"
								style={styleOf(cell)}
								title={detail(deck, report.archetypes[column], cell)}
								onpointerenter={() => (pointed = { row, column })}
							>
								<span class="block leading-4.5 font-semibold">{percent(rateOf(cell), 0)}</span>
								<span class="block text-[0.6875rem] leading-3 text-foreground/65"
									>{record(cell)}</span
								>
							</td>
						{/if}
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>
