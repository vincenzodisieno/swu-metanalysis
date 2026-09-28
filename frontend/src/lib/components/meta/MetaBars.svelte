<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { aspectDot } from '$lib/aspects';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import type { Registry } from '$api-registry/schema';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

	interface Props {
		rows: DeckScore[];
		loading?: boolean;
		/** Where a row leads, or null on an axis whose rows are not archetypes. */
		href?: (deck: DeckScore) => string | null;
		/** How many bars before the rest are folded away. */
		limit?: number;
	}

	let { rows, loading = false, href, limit = 25 }: Props = $props();

	const shown = $derived(rows.slice(0, limit));

	/**
	 * Bars measured against the biggest one on screen, not against a fixed
	 * ceiling.
	 *
	 * A format where nothing passes eight per cent would draw every bar in the
	 * left third of its track and say nothing about the differences between
	 * them, which is the whole reason to look at bars rather than at the column
	 * of numbers beside them. The numbers are printed anyway, so nothing is
	 * being hidden by the scaling - only the distances are made legible.
	 */
	const peak = $derived(Math.max(...shown.map((deck) => deck.metaPercentage), 1));

	const width = (value: number) => `${Math.max((value / peak) * 100, 1.5)}%`;

	/**
	 * Win rate as a deviation from even, drawn either side of a centre line.
	 *
	 * Every match is stored from both sides, so the field's win rate is fifty by
	 * construction: fifty is the axis, not the floor, and a bar growing from
	 * zero would make a 48% deck look like it wins nearly as often as a 52% one.
	 */
	const EDGE_RANGE = 10;

	const edge = (value: number) => Math.max(-EDGE_RANGE, Math.min(value - 50, EDGE_RANGE));

	/* The same thresholds the table colours by: the shrunk rate has a narrow
	   spread, so two points either side is what separates a good deck from an
	   even one. */
	const winClass = (value: number) =>
		value >= 52 ? 'text-success' : value <= 48 ? 'text-destructive' : 'text-foreground';
</script>

{#if loading}
	<div class="flex flex-col gap-2">
		{#each { length: 8 }, row (row)}
			<Skeleton class="h-11 w-full" rounded="md" />
		{/each}
	</div>
{:else if shown.length === 0}
	<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
{:else}
	<div class="flex flex-col gap-3">
		<ul class="flex flex-col">
			{#each shown as deck, index (deck.label)}
				{@const link = href?.(deck) ?? null}
				<li class="border-b border-border/60 last:border-0">
					<!-- The whole row is the target where there is one: on a phone the
						 name alone is a tap area of one line. -->
					<svelte:element
						this={link ? 'a' : 'div'}
						href={link ?? undefined}
						class="flex min-w-0 items-center gap-2 py-1.5 {link ? 'hover:bg-accent/40' : ''}"
					>
						<span class="w-5 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
							{index + 1}
						</span>

						<!-- The slot is always there, with or without a picture in it: a row
							 for a leader with one aspect has no colour to show, and dropping
							 the slot shifted its name left of every other name in the list. -->
						{#if deck.leader}
							<CardImage
								name={deck.leader}
								type="Leader"
								class="h-9 w-13 shrink-0 rounded bg-muted"
							/>
						{:else}
							<span class="flex h-9 w-13 shrink-0 items-center justify-center">
								<span class="h-3 w-3 rounded-full {aspectDot(deck.aspect)}"></span>
							</span>
						{/if}

						<span class="flex min-w-0 flex-1 flex-col gap-1">
							<span class="flex min-w-0 items-baseline justify-between gap-2">
								<span class="min-w-0 truncate text-sm" title={deck.label}>{deck.label}</span>
								<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
									{m.meta_bars_entries({
										entries: deck.entries,
										percent: deck.metaPercentage.toFixed(1)
									})}
								</span>
							</span>
							<!-- The share as length, which is the whole point of this view:
								 four numbers in a column are compared by reading, four bars by
								 looking. -->
							<span class="block h-2 w-full overflow-hidden rounded-full bg-muted">
								<span
									class="block h-full rounded-full {aspectDot(deck.aspect)}"
									style="width: {width(deck.metaPercentage)}"
								></span>
							</span>
						</span>

						<!-- The win rate, drawn from the middle: right of the line is above
							 even, left of it below. It is half of what this page is for, so
							 it is set at the size of a figure rather than of a footnote. -->
						<span class="hidden w-40 shrink-0 flex-col gap-1 sm:flex">
							<span
								class="text-right text-base leading-none font-semibold tabular-nums {winClass(
									deck.winPercentage
								)}"
							>
								{deck.winPercentage.toFixed(1)}%
							</span>
							<span class="relative block h-2.5 w-full rounded-full bg-muted">
								<span class="absolute inset-y-0 left-1/2 w-px bg-border"></span>
								{#if edge(deck.winPercentage) >= 0}
									<span
										class="absolute inset-y-0 left-1/2 rounded-r-full bg-success"
										style="width: {(edge(deck.winPercentage) / EDGE_RANGE) * 50}%"
									></span>
								{:else}
									<span
										class="absolute inset-y-0 rounded-l-full bg-destructive"
										style="right: 50%; width: {(-edge(deck.winPercentage) / EDGE_RANGE) * 50}%"
									></span>
								{/if}
							</span>
						</span>

						<span
							class="w-14 shrink-0 text-right text-base font-semibold tabular-nums sm:hidden {winClass(
								deck.winPercentage
							)}"
						>
							{deck.winPercentage.toFixed(1)}%
						</span>
					</svelte:element>
				</li>
			{/each}
		</ul>

		<p class="text-xs text-muted-foreground">
			{m.meta_bars_hint({ shown: shown.length, total: rows.length })}
		</p>
	</div>
{/if}
