<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import type { CardType } from '$lib/cards.svelte';
	import type { Registry } from '$api-registry/schema';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import CollectionCoverage from '$lib/components/decks/CollectionCoverage.svelte';
	import ListChanges from '$lib/components/decks/ListChanges.svelte';
	import OpponentOdds from '$lib/components/decks/OpponentOdds.svelte';
	import SimilarLists from '$lib/components/decks/SimilarLists.svelte';
	import VerdictSummary from '$lib/components/decks/VerdictSummary.svelte';
	import { signed } from '$lib/figures';

	type Analysis = Registry['decks.decks.analyze']['types']['response']['data'];
	type Slot = Analysis['main'][number];

	/**
	 * One list held against the meta: the verdict, what it rests on, what the results
	 * would change, then the list card by card.
	 *
	 * `name` is what the list is called, for the export file and the wishlist.
	 */
	let { analysis, name }: { analysis: Analysis; name: string } = $props();

	const verdict = $derived(analysis.verdict);

	const STANDING: Record<string, { label: () => string; class: string }> = {
		pillar: { label: m.deck_standing_pillar, class: 'text-primary' },
		common: { label: m.deck_standing_common, class: 'text-foreground' },
		rare: { label: m.deck_standing_rare, class: 'text-warning' },
		unplayed: { label: m.deck_standing_unplayed, class: 'text-destructive' }
	};

	const byCost = (a: Slot, b: Slot) =>
		(a.card?.cost ?? 99) - (b.card?.cost ?? 99) || a.name.localeCompare(b.name);
	const main = $derived([...analysis.main].sort(byCost));
	const side = $derived([...analysis.side].sort(byCost));

	const exportDeck = $derived({
		leader: analysis.leader?.name ?? null,
		base: analysis.base?.name ?? null,
		main: analysis.main.map((slot) => ({ name: slot.name, quantity: slot.quantity })),
		side: analysis.side.map((slot) => ({ name: slot.name, quantity: slot.quantity }))
	});

	// The whole list, leader and base included: a deck needs them as much as the fifty.
	const coverageCards = $derived([
		...(analysis.leader ? [{ name: analysis.leader.name, quantity: 1 }] : []),
		...(analysis.base ? [{ name: analysis.base.name, quantity: 1 }] : []),
		...exportDeck.main,
		...exportDeck.side
	]);

	const edgeClass = (edge: number) => (edge >= 0 ? 'text-success' : 'text-destructive');
</script>

{#snippet block(title: string, hint: string, body: import('svelte').Snippet)}
	<section class="flex min-w-0 flex-col gap-2">
		<div>
			<h2 class="font-display text-lg font-semibold">{title}</h2>
			{#if hint}<p class="text-sm text-pretty text-muted-foreground">{hint}</p>{/if}
		</div>
		{@render body()}
	</section>
{/snippet}

{#snippet row(slot: Slot)}
	<li class="flex items-center gap-3 px-3 py-1.5">
		<span class="w-3 shrink-0 text-right font-semibold tabular-nums">{slot.quantity}</span>
		<CardImage
			name={slot.name}
			type={slot.card?.type as CardType | undefined}
			art={slot.card ? { front: slot.card.frontArt, back: slot.card.backArt } : null}
			shape="strip"
			class="h-9 w-14 shrink-0 rounded-[5px]"
			alt=""
		/>
		<span class="flex min-w-0 flex-1 flex-col leading-tight">
			{#if slot.card}
				<a
					href={resolve('/(site)/(public)/cards/[id]', { id: String(slot.card.id) })}
					class="flex min-w-0 text-sm hover:underline"
				>
					<CardName
						name={slot.name}
						type={slot.card.type as CardType | undefined}
						art={{ front: slot.card.frontArt, back: slot.card.backArt }}
					>
						<span class="font-medium">{slot.card.name}</span>
						{#if slot.card.subtitle}
							<span class="text-muted-foreground">· {slot.card.subtitle}</span>
						{/if}
					</CardName>
				</a>
			{:else}
				<span class="truncate text-sm text-destructive" title={m.deck_problem_unresolved()}>
					{slot.name}
				</span>
			{/if}
			{#if slot.standing}
				<span class="truncate text-xs text-muted-foreground tabular-nums">
					<span class={STANDING[slot.standing].class}>{STANDING[slot.standing].label()}</span>
					{#if slot.inclusion !== null && slot.standing !== 'unplayed'}
						· {m.suggestion_inclusion({ percent: Math.round(slot.inclusion) })}
					{/if}
					{#if slot.typical !== null && slot.typical !== slot.quantity}
						· {m.deck_typical({ count: slot.typical })}
					{/if}
				</span>
			{/if}
		</span>
		{#if slot.edge !== null}
			<span
				class="shrink-0 text-sm font-medium tabular-nums {edgeClass(slot.edge)}"
				title={m.suggestion_edge_hint()}
			>
				{signed(slot.edge)}
			</span>
		{/if}
	</li>
{/snippet}

{#snippet cardList(slots: Slot[])}
	<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
		{#each slots as slot, index (`${slot.name}-${index}`)}
			{@render row(slot)}
		{/each}
	</ul>
{/snippet}

<div class="flex flex-col gap-6">
	<VerdictSummary {analysis} {name} {exportDeck} />

	{#if verdict}
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
			{#snippet opponents()}
				<OpponentOdds opponents={verdict.opponents} />
			{/snippet}
			{@render block(m.verdict_opponents_title(), m.verdict_opponents_hint(), opponents)}

			<div class="flex min-w-0 flex-col gap-6">
				{#if verdict.changes}
					{@const changes = verdict.changes}
					{#snippet changeList()}
						<ListChanges {changes} />
					{/snippet}
					{@render block(m.change_title(), m.change_hint(), changeList)}
				{/if}
				{#snippet similar()}
					<SimilarLists lists={verdict.similar.closest} mainCount={analysis.mainCount} />
				{/snippet}
				{@render block(m.similar_title(), '', similar)}
			</div>
		</div>
	{/if}

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
		{#snippet mainList()}{@render cardList(main)}{/snippet}
		{@render block(
			m.suggestion_main({ count: analysis.mainCount }),
			analysis.archetype ? m.deck_standing_hint() : '',
			mainList
		)}

		<div class="flex min-w-0 flex-col gap-6">
			{#if side.length > 0}
				{#snippet sideList()}{@render cardList(side)}{/snippet}
				{@render block(m.suggestion_side({ count: analysis.sideCount }), '', sideList)}
			{/if}
			<CollectionCoverage cards={coverageCards} source={name} />
		</div>
	</div>
</div>
