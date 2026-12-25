<script lang="ts">
	import { aspectDot } from '$lib/aspects';
	import { archetypePath } from '$lib/archetype';
	import { m } from '$lib/paraglide/messages';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import { percent, signed } from '$lib/figures';

	/**
	 * Where the week's share went, one track per archetype.
	 *
	 * The movers panel above answers "what is the news" and stops at three names
	 * each way, which is the right length for a headline and the wrong one for
	 * the question this answers: whether the week moved at all. Six names out of
	 * twelve moving a tenth of a point is a quiet week, and a list of the three
	 * largest cannot say so - the three largest exist every week.
	 *
	 * Drawn as the distance between two points rather than as two bars: the
	 * quantity being read is the move, and a pair of bars makes the reader
	 * subtract two lengths to find it. Every track shares one scale, so a row
	 * that barely changed is visibly shorter than one that did - which is the
	 * whole reading, and it survives being 200px wide on a phone.
	 */
	type Row = {
		leader: string;
		base: string;
		aspect: string;
		metaPercentage: number;
		previousMetaPercentage: number | null;
		metaDelta: number | null;
		isNew: boolean;
	};

	interface Props {
		archetypes: Row[];
	}

	let { archetypes }: Props = $props();

	/**
	 * Ordered by where they stand now, not by how far they moved.
	 *
	 * Sorted by the move it would be a second copy of the movers panel; sorted
	 * by share it is the week's table with the movement drawn on it, and the
	 * decks a reader is looking for are where they expect them.
	 */
	const rows = $derived([...archetypes].sort((a, b) => b.metaPercentage - a.metaPercentage));

	/*
	 * One scale for every track, taken from the largest share on either side of
	 * the week and never below a floor: a week in which nothing passes 4% would
	 * otherwise stretch to fill the width and look like a format of giants.
	 */
	const FLOOR = 10;
	const scale = $derived(
		Math.max(
			FLOOR,
			...rows.map((row) => Math.max(row.metaPercentage, row.previousMetaPercentage ?? 0))
		)
	);

	const along = (value: number) => `${(value / scale) * 100}%`;

	const from = (row: Row) => row.previousMetaPercentage ?? 0;

	const toneOf = (delta: number) =>
		delta > 0 ? 'text-success' : delta < 0 ? 'text-destructive' : 'text-muted-foreground';
</script>

{#if rows.length > 0}
	<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
		{#each rows as row (row.leader + row.base)}
			{@const now = row.metaPercentage}
			{@const before = from(row)}
			{@const arrived = row.isNew || row.metaDelta === null}
			<li>
				<a
					href={archetypePath(row.leader, row.base)}
					class="flex items-center gap-3 px-3 py-1.5 hover:bg-accent/40"
				>
					<DeckName
						leader={row.leader}
						base={row.base}
						aspect={row.aspect}
						subtitle={false}
						class="w-40 shrink-0 sm:w-56"
					/>
					<!-- The track repeats figures already in the row, so it is left out of the
						 reading order. -->
					<span
						class="relative h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
						aria-hidden="true"
					>
						<!-- Where the deck stood a week ago, kept faint so the move reads against the
							 size of the deck. -->
						<span
							class="absolute inset-y-0 left-0 rounded-full {aspectDot(row.aspect)} opacity-35"
							style="width: {along(arrived ? now : before)}"
						></span>
						<!-- A deck nobody registered last week did not move from zero: painting its
							 whole share as growth made a first appearance the largest rise of every
							 new set. -->
						{#if !arrived}
							<span
								class="absolute inset-y-0 rounded-full {now >= before
									? 'bg-success'
									: 'bg-destructive'}"
								style="left: {along(Math.min(before, now))}; width: {along(Math.abs(now - before))}"
							></span>
						{/if}
					</span>
					<span class="w-12 shrink-0 text-right text-sm font-semibold tabular-nums">
						{percent(now)}
					</span>
					<span
						class="w-12 shrink-0 text-right text-sm tabular-nums {toneOf(
							arrived ? 0 : (row.metaDelta ?? 0)
						)}"
					>
						{arrived ? m.weekly_first_time() : signed(row.metaDelta ?? 0)}
					</span>
				</a>
			</li>
		{/each}
	</ul>
{/if}
