<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import { deckColour } from '$lib/leader-colours';
	import { intervalClass } from '$lib/bands';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import Meter from '$lib/components/common/Meter.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import MovementMark from '$lib/components/meta/MovementMark.svelte';
	import type { Registry } from '$api-registry/schema';
	import { percent } from '$lib/figures';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

	interface Props {
		decks: DeckScore[];
		loading?: boolean;
		limit?: number;
	}

	let { decks, loading = false, limit = 9 }: Props = $props();

	const shown = $derived(decks.slice(0, limit));
	const peak = $derived(Math.max(1, ...shown.map((deck) => deck.metaRelevance)));
</script>

<div class="overflow-hidden rounded-lg border border-border bg-card">
	<div
		class="flex h-9 items-center gap-3 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground"
	>
		<span class="flex-1">{m.meta_deck()}</span>
		<span class="w-18 text-right whitespace-nowrap sm:w-32">{m.meta_relevance()}</span>
		<span class="w-16 text-right whitespace-nowrap sm:w-20">{m.home_versus_field_short()}</span>
	</div>
	<ol class="divide-y divide-border/60">
		{#if loading}
			{#each { length: limit }, row (row)}
				<li class="px-3 py-1.5"><Skeleton class="h-9 w-full" /></li>
			{/each}
		{/if}
		{#each loading ? [] : shown as deck, index (deck.label)}
			<li>
				<a
					href={archetypePath(deck.leader, deck.base)}
					class="flex items-center gap-3 px-3 py-1.5 hover:bg-accent/40"
				>
					<span
						class="hidden w-4 shrink-0 text-right text-sm text-muted-foreground tabular-nums sm:block"
					>
						{index + 1}
					</span>
					<DeckName leader={deck.leader} base={deck.base} aspect={deck.aspect} class="flex-1" />
					<span class="flex w-18 shrink-0 items-center justify-end gap-2.5 sm:w-32">
						<Meter
							value={deck.metaRelevance}
							{peak}
							barClass={aspectDot(deckColour(deck))}
							class="hidden flex-1 sm:block"
						/>
						<span class="flex items-center gap-1 font-semibold tabular-nums">
							<MovementMark {deck} />
							{percent(deck.metaRelevance)}
						</span>
					</span>
					<span
						class="w-16 shrink-0 text-right font-semibold tabular-nums sm:w-20 {intervalClass(
							deck.metaWinInterval
						)}"
					>
						{percent(deck.metaWinPercentage)}
					</span>
				</a>
			</li>
		{/each}
	</ol>
</div>
