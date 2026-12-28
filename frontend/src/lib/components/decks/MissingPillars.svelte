<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import type { CardType } from '$lib/cards.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import type { Registry } from '$api-registry/schema';
	import { decimal } from '$lib/figures';

	type Pillar =
		Registry['decks.decks.analyze']['types']['response']['data']['missingPillars'][number];

	/**
	 * The pillars the list lacks, by name. "What to change" cannot stand in for this: it
	 * is silent under ten lists and stops when there is nothing left to take out.
	 */
	let { pillars }: { pillars: Pillar[] } = $props();

	const mostPlayedFirst = $derived([...pillars].sort((a, b) => b.inclusion - a.inclusion));
	const artOf = ({ card }: Pillar) => (card ? { front: card.frontArt, back: card.backArt } : null);
</script>

{#snippet label(pillar: Pillar)}
	<CardName
		name={pillar.name}
		type={pillar.card?.type as CardType | undefined}
		art={artOf(pillar)}
		class="text-sm"
	>
		<span class="font-medium">{pillar.card?.name ?? pillar.name}</span>
		{#if pillar.card?.subtitle}
			<span class="text-muted-foreground">· {pillar.card.subtitle}</span>
		{/if}
	</CardName>
{/snippet}

<div class="flex flex-col gap-2.5 border-t border-border pt-4">
	<div>
		<h3 class="font-display text-base font-semibold">{m.missing_pillars_title()}</h3>
		<p class="text-sm text-pretty text-muted-foreground">{m.missing_pillars_hint()}</p>
	</div>
	<ul class="grid grid-cols-1 gap-x-5 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
		{#each mostPlayedFirst as pillar (pillar.name)}
			<li class="flex min-w-0 items-center gap-3">
				<CardImage
					name={pillar.name}
					type={pillar.card?.type as CardType | undefined}
					art={artOf(pillar)}
					shape="strip"
					class="h-9 w-14 shrink-0 rounded-[5px]"
					alt=""
				/>
				<span class="flex min-w-0 flex-1 flex-col leading-tight">
					{#if pillar.card}
						<a
							href={resolve('/(site)/(public)/cards/[id]', { id: String(pillar.card.id) })}
							class="flex min-w-0 hover:underline"
						>
							{@render label(pillar)}
						</a>
					{:else}
						{@render label(pillar)}
					{/if}
					<span class="text-xs text-muted-foreground tabular-nums">
						{m.missing_pillars_share({ inclusion: decimal(pillar.inclusion, 0) })}
						· {m.deck_typical({ count: pillar.typical })}
					</span>
				</span>
			</li>
		{/each}
	</ul>
</div>
