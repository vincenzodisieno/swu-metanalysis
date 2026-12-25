<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { cardParts } from '$lib/archetype';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import type { Registry } from '$api-registry/schema';
	import { decimal, signed } from '$lib/figures';

	type Verdict = NonNullable<
		Registry['decks.decks.analyze']['types']['response']['data']['verdict']
	>;
	type Changes = NonNullable<Verdict['changes']>;
	type Change = Changes['add'][number];

	/** What the archetype's results would change in the list, each card with its reason. */
	let { changes }: { changes: Changes } = $props();

	function reasonOf(change: Change): string {
		const inclusion = decimal(change.inclusion, 0);
		switch (change.reason) {
			case 'pillar':
				return m.change_pillar({ inclusion });
			case 'copies':
				return m.change_copies({ inclusion });
			case 'performer':
				return m.change_performer({ inclusion, edge: signed(change.edge ?? 0) });
			case 'losing':
				return m.change_losing({ edge: signed(change.edge ?? 0) });
			case 'unplayed':
				return m.change_unplayed();
			case 'spare':
				return m.change_spare();
		}
	}
</script>

{#snippet rows(title: string, cards: Change[], sign: string, tone: string)}
	{#if cards.length > 0}
		<div class="bg-muted px-3 py-1.5 text-[0.8125rem] font-medium text-muted-foreground">
			{title}
		</div>
		<ul class="divide-y divide-border/60">
			{#each cards as card (card.name)}
				{@const parts = cardParts(card.name)}
				<li class="flex items-center gap-3 px-3 py-1.5">
					<span class="w-6 shrink-0 text-right font-semibold tabular-nums {tone}">
						{sign}{card.quantity}
					</span>
					<CardImage
						name={card.name}
						shape="strip"
						class="h-9 w-14 shrink-0 rounded-[5px]"
						alt=""
					/>
					<CardName name={card.name} class="flex flex-1 flex-col leading-tight">
						<span class="truncate text-sm font-medium">{parts.character}</span>
						<span class="text-xs whitespace-normal text-muted-foreground">{reasonOf(card)}</span>
					</CardName>
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

<div class="overflow-hidden rounded-lg border border-border bg-card">
	{#if changes.add.length === 0}
		<p class="px-3 py-6 text-sm text-muted-foreground">{m.change_nothing()}</p>
	{:else}
		{@render rows(m.change_add_title(), changes.add, '+', 'text-success')}
		{@render rows(m.change_cut_title(), changes.cut, '−', 'text-destructive')}
	{/if}
</div>
