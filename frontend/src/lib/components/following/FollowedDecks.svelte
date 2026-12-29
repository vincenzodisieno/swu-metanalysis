<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { archetypePath } from '$lib/archetype';
	import { percent, signed } from '$lib/figures';
	import { m } from '$lib/paraglide/messages';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import type { Registry } from '$api-registry/schema';

	type Deck = Registry['following.following.index']['types']['response']['data']['decks'][number];

	/** The decks a reader follows: how much they are played, since when, and how they do. */
	interface Props {
		decks: Deck[];
		/** Given where the list can be changed; the home page only shows it. */
		onremove?: (deck: Deck) => void;
	}

	let { decks, onremove }: Props = $props();

	const toneOf = (delta: number) =>
		delta > 0 ? 'text-success' : delta < 0 ? 'text-destructive' : '';
</script>

<div class="overflow-hidden rounded-lg border border-border bg-card">
	<div
		class="flex h-9 items-center gap-3 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground"
	>
		<span class="flex-1">{m.meta_deck()}</span>
		<span class="w-16 text-right">{m.meta_relevance_short()}</span>
		<span class="w-16 text-right whitespace-nowrap">{m.home_versus_field_short()}</span>
		{#if onremove}<span class="w-9"></span>{/if}
	</div>
	<ul class="divide-y divide-border/60">
		{#each decks as deck (`${deck.leader}|${deck.base}`)}
			<li class="flex items-center hover:bg-accent/40">
				<a
					href={archetypePath(deck.leader, deck.base)}
					class="flex min-w-0 flex-1 items-center gap-3 px-3 py-1.5"
				>
					<DeckName
						leader={deck.leader}
						base={deck.base}
						aspect={deck.aspect}
						subtitle={false}
						class="flex-1"
					/>
					{#if deck.figures}
						<span class="flex w-16 shrink-0 flex-col items-end leading-tight tabular-nums">
							<span class="font-semibold">{percent(deck.figures.metaRelevance)}</span>
							{#if deck.metaDelta !== null}
								<span
									class="text-xs {toneOf(deck.metaDelta)}"
									title={m.archetype_since_last_week({ change: signed(deck.metaDelta) })}
								>
									{signed(deck.metaDelta)}
								</span>
							{/if}
						</span>
						<span class="w-16 shrink-0 text-right font-semibold tabular-nums">
							{percent(deck.figures.metaWinPercentage)}
						</span>
					{:else}
						<span class="shrink-0 text-sm text-muted-foreground">{m.following_deck_absent()}</span>
					{/if}
				</a>
				{#if onremove}
					<button
						type="button"
						class="mr-2 flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
						aria-label={m.following_stop({ name: `${deck.leader} · ${deck.base}` })}
						title={m.following_unfollow()}
						onclick={() => onremove(deck)}
					>
						<X class="size-4" aria-hidden="true" />
					</button>
				{/if}
			</li>
		{/each}
	</ul>
</div>
