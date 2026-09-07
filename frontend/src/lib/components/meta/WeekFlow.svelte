<script lang="ts">
	import { aspectDot } from '$lib/aspects';
	import { archetypePath } from '$lib/archetype';
	import { m } from '$lib/paraglide/messages';
	import CardImage from '$lib/components/common/CardImage.svelte';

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

	const percent = (value: number) => `${(value / scale) * 100}%`;

	const from = (row: Row) => row.previousMetaPercentage ?? 0;

	const signed = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}`;
</script>

{#if rows.length > 0}
	<ul class="flex flex-col divide-y divide-border">
		{#each rows as row (row.leader + row.base)}
			{@const now = row.metaPercentage}
			{@const before = from(row)}
			{@const grew = now >= before}
			{@const arrived = row.isNew || row.metaDelta === null}
			<li>
				<!-- eslint-disable svelte/no-navigation-without-resolve -- archetypePath resolves the route and appends the pair -->
				<a
					href={archetypePath(row.leader, row.base)}
					class="flex min-h-11 flex-col gap-1 py-2 hover:bg-accent/40 sm:flex-row sm:items-center sm:gap-3"
				>
					<span class="flex min-w-0 items-center gap-2 sm:w-56 sm:shrink-0">
						<CardImage
							name={row.leader}
							type="Leader"
							class="h-9 w-14 shrink-0 rounded bg-muted"
							preview={false}
						/>
						<span class="flex min-w-0 flex-col text-sm leading-tight">
							<span class="flex min-w-0 items-center gap-1.5">
								<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(row.aspect)}"></span>
								<span class="truncate" title={row.leader}>{row.leader}</span>
							</span>
							<span class="truncate text-xs text-muted-foreground" title={row.base}>{row.base}</span
							>
						</span>
					</span>

					<span class="flex min-w-0 flex-1 items-center gap-3">
						<!-- The track is decoration over numbers that are already in the
							 row, so it is hidden from the reading order rather than
							 described twice. -->
						<span
							class="relative h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
							aria-hidden="true"
						>
							<!-- Where the deck stood a week ago, kept as a faint fill so the
								 move reads against the size of the deck rather than in the
								 abstract. -->
							<!-- aspectDot is the aspect's background class; the same token
								 the row's own dot carries, so the fill and the dot cannot
								 disagree about which deck this is. -->
							<span
								class="absolute inset-y-0 left-0 rounded-full {aspectDot(row.aspect)} opacity-25"
								style="width: {percent(arrived ? now : before)}"
							></span>
							<!-- A deck nobody registered last week did not move from zero: it
								 has no previous week, and painting its whole share as growth
								 makes a first appearance the largest rise on the page every
								 time a set opens. -->
							{#if !arrived}
								<span
									class="absolute inset-y-0 rounded-full {grew ? 'bg-success' : 'bg-destructive'}"
									style="left: {percent(Math.min(before, now))}; width: {percent(
										Math.abs(now - before)
									)}"
								></span>
							{/if}
							<span class="absolute inset-y-0 w-0.5 bg-foreground" style="left: {percent(now)}"
							></span>
						</span>

						<span class="flex shrink-0 flex-col items-end text-sm leading-tight tabular-nums">
							<span class="whitespace-nowrap">{now.toFixed(1)}%</span>
							<span class="text-xs">
								{#if arrived || row.metaDelta === null}
									<span class="text-muted-foreground">{m.weekly_first_time()}</span>
								{:else}
									<span
										class={row.metaDelta > 0
											? 'text-success'
											: row.metaDelta < 0
												? 'text-destructive'
												: 'text-muted-foreground'}
									>
										{signed(row.metaDelta)}
									</span>
								{/if}
							</span>
						</span>
					</span>
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</li>
		{/each}
	</ul>
{/if}
