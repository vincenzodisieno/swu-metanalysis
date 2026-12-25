<script lang="ts" module>
	import type { CardType } from '$lib/cards.svelte';

	export type CardFigure = {
		/** Null where the name was never matched to the catalog, so there is no page to open. */
		id: number | null;
		name: string;
		detail: string;
		figure: string;
		/** The printing's own, where the caller has it; see CardImage. */
		type?: CardType;
		art?: { front: string; back: string | null } | null;
		tone?: string;
	};
	export type CardGroup = { title: string; cards: CardFigure[] };
</script>

<script lang="ts">
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { cardParts } from '$lib/archetype';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';

	/** Two short lists of cards in one box: most played and best, rising and falling. */
	interface Props {
		groups: CardGroup[];
		loading?: boolean;
		empty?: string;
	}

	let { groups, loading = false, empty = m.common_no_results() }: Props = $props();

	const hrefOf = (card: CardFigure) =>
		card.id === null ? undefined : resolve('/(site)/(public)/cards/[id]', { id: String(card.id) });

	const filled = $derived(groups.filter((group) => group.cards.length > 0));
</script>

<div class="overflow-hidden rounded-lg border border-border bg-card">
	{#if loading}
		{#each { length: 8 }, row (row)}
			<div class="px-3 py-1.5"><Skeleton class="h-9 w-full" /></div>
		{/each}
	{:else}
		{#each filled as group, index (index)}
			{#if group.title}
				<div class="bg-muted px-3 py-1.5 text-[0.8125rem] font-medium text-muted-foreground">
					{group.title}
				</div>
			{/if}
			<ul class="divide-y divide-border/60">
				{#each group.cards as card (card.name)}
					{@const parts = cardParts(card.name)}
					<li>
						<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved in hrefOf -->
						<svelte:element
							this={card.id === null ? 'div' : 'a'}
							href={hrefOf(card)}
							class="flex items-center gap-3 px-3 py-1.5 hover:bg-accent/40"
						>
							<CardImage
								name={card.name}
								type={card.type}
								art={card.art}
								shape="strip"
								class="h-9 w-16 shrink-0 rounded-[5px]"
								alt=""
							/>
							<CardName
								name={card.name}
								type={card.type}
								art={card.art}
								class="flex flex-1 flex-col leading-tight"
							>
								<span class="truncate text-sm font-medium">{parts.character}</span>
								<span class="truncate text-xs text-muted-foreground tabular-nums">
									{card.detail}
								</span>
							</CardName>
							<span class="shrink-0 font-semibold tabular-nums {card.tone ?? ''}">
								{card.figure}
							</span>
						</svelte:element>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</li>
				{/each}
			</ul>
		{:else}
			<p class="px-3 py-6 text-sm text-muted-foreground">{empty}</p>
		{/each}
	{/if}
</div>
