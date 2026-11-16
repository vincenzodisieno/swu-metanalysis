<script lang="ts">
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import type { CardType } from '$lib/cards.svelte';
	import type { Registry } from '$api-registry/schema';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import DeckExportBar from '$lib/components/decks/DeckExportBar.svelte';
	import type { Snippet } from 'svelte';
	import { MAIN_DECK_SIZE } from '$shared/star_wars';

	type Suggestion = Registry['meta.meta.deck_suggestion']['types']['response']['data'];
	type Slot = Suggestion['main'][number];

	/** `extra` is what the page puts under the list - the collection, for a reader with one. */
	let { suggestion, extra }: { suggestion: Suggestion; extra?: Snippet } = $props();

	/**
	 * Closed until the reader opens it: the page is about the archetype's
	 * figures, and a fifty-card list above the tables pushed them a screen down
	 * for everybody who came for the tables. Opened once, it stays open from one
	 * archetype to the next - a per-browser preference, so a refused storage
	 * only means it starts closed again.
	 */
	const KEY = 'suggestion:open';
	let collapsed = $state(true);
	// After mounting, not while hydrating: the server drew it closed, and the
	// stored choice is something only the browser knows.
	$effect(() => {
		try {
			collapsed = localStorage.getItem(KEY) !== '1';
		} catch {
			/* see above */
		}
	});

	function toggle() {
		collapsed = !collapsed;
		try {
			if (collapsed) localStorage.removeItem(KEY);
			else localStorage.setItem(KEY, '1');
		} catch {
			/* see above */
		}
	}

	/**
	 * Below this many lists the suggestion is a sketch: the pillars are whatever
	 * a handful of players agreed on, and the choices are their weekend.
	 */
	const THIN_LISTS = 10;

	const byCost = (a: Slot, b: Slot) =>
		(a.card?.cost ?? 99) - (b.card?.cost ?? 99) || a.name.localeCompare(b.name);

	const groups = $derived(
		(
			[
				['pillar', m.suggestion_group_pillar(), m.suggestion_group_pillar_hint()],
				['performer', m.suggestion_group_performer(), m.suggestion_group_performer_hint()],
				['filler', m.suggestion_group_filler(), m.suggestion_group_filler_hint()]
			] as const
		)
			.map(([reason, title, hint]) => ({
				reason,
				title,
				hint,
				slots: suggestion.main.filter((slot) => slot.reason === reason).sort(byCost),
				count: suggestion.main
					.filter((slot) => slot.reason === reason)
					.reduce((sum, slot) => sum + slot.quantity, 0)
			}))
			.filter((group) => group.slots.length > 0)
	);

	const side = $derived([...suggestion.side].sort(byCost));

	const label = (card: Slot['card'], fallback: string) =>
		card ? (card.subtitle ? `${card.name} | ${card.subtitle}` : card.name) : fallback;

	const exportDeck = $derived({
		leader: suggestion.leaderCard
			? `${suggestion.leaderCard.name}${suggestion.leaderCard.subtitle ? ` | ${suggestion.leaderCard.subtitle}` : ''}`
			: suggestion.leader,
		base: suggestion.baseCard?.name ?? null,
		main: suggestion.main.map((slot) => ({ name: slot.name, quantity: slot.quantity })),
		side: suggestion.side.map((slot) => ({ name: slot.name, quantity: slot.quantity }))
	});

	const edgeClass = (edge: number | null) =>
		edge === null ? 'text-muted-foreground' : edge >= 0 ? 'text-success' : 'text-destructive';
</script>

{#snippet row(slot: Slot)}
	<li class="flex items-center gap-2 py-1">
		<span class="w-5 shrink-0 text-right text-sm font-semibold tabular-nums">{slot.quantity}</span>
		<span class="w-4 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
			{slot.card?.cost ?? ''}
		</span>
		<CardImage
			name={label(slot.card, slot.name)}
			type={slot.card?.type as CardType | undefined}
			art={slot.card ? { front: slot.card.frontArt, back: slot.card.backArt } : null}
			class="h-12 w-9 shrink-0 bg-muted"
		/>
		{#if slot.card}
			<a
				href={resolve('/(site)/(public)/cards/[id]', { id: String(slot.card.id) })}
				class="min-w-0 flex-1 truncate text-sm hover:underline"
			>
				<CardName
					name={label(slot.card, slot.name)}
					type={slot.card.type as CardType | undefined}
					art={{ front: slot.card.frontArt, back: slot.card.backArt }}
				/>
			</a>
		{:else}
			<span class="min-w-0 flex-1 truncate text-sm">{slot.name}</span>
		{/if}
		<!-- How widely it is played and what it did, both in one cell: a pillar is
			 read by the first number, a choice by the second. -->
		<span class="flex shrink-0 flex-col items-end leading-tight">
			<span class="text-xs text-muted-foreground tabular-nums">
				{m.suggestion_inclusion({ percent: Math.round(slot.inclusion) })}
			</span>
			<span
				class="text-xs tabular-nums {edgeClass(slot.edge)}"
				title={slot.edge === null ? m.suggestion_edge_none() : m.suggestion_edge_hint()}
			>
				{slot.edge === null ? '—' : `${slot.edge >= 0 ? '+' : ''}${slot.edge.toFixed(1)}`}
			</span>
		</span>
	</li>
{/snippet}

<Card>
	{#snippet header()}
		<button
			type="button"
			class="flex w-full items-center justify-between gap-3 text-left"
			aria-expanded={!collapsed}
			aria-controls="deck-suggestion-body"
			onclick={toggle}
		>
			<span class="flex items-center gap-2">
				<Sparkles class="size-5 text-primary" aria-hidden="true" />
				<h2 class="text-lg font-semibold">{m.suggestion_title()}</h2>
			</span>
			<span class="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
				{collapsed ? m.suggestion_show() : m.suggestion_hide()}
				<ChevronDown
					class="size-4 transition-transform {collapsed ? '' : 'rotate-180'}"
					aria-hidden="true"
				/>
			</span>
		</button>
		{#if !collapsed}
			<p class="text-sm text-muted-foreground">
				{m.suggestion_intro({ decks: suggestion.decks })}
			</p>
		{/if}
	{/snippet}

	<div id="deck-suggestion-body" class="flex flex-col gap-4" hidden={collapsed}>
		{#if suggestion.decks < THIN_LISTS}
			<p class="text-sm text-warning">{m.suggestion_thin({ decks: suggestion.decks })}</p>
		{/if}

		<!-- The two cards that are not in the fifty, named as the printings most
			 of these lists registered: an aspect base has to be one card. -->
		<div class="flex flex-wrap items-center gap-3">
			{#if suggestion.leaderCard}
				<div class="flex items-center gap-2">
					<CardImage
						name={label(suggestion.leaderCard, suggestion.leader)}
						type="Leader"
						art={{
							front: suggestion.leaderCard.frontArt,
							back: suggestion.leaderCard.backArt
						}}
						class="h-12 w-17 shrink-0 bg-muted"
					/>
					<span class="text-sm">{label(suggestion.leaderCard, suggestion.leader)}</span>
				</div>
			{/if}
			{#if suggestion.baseCard}
				<div class="flex items-center gap-2">
					<CardImage
						name={suggestion.baseCard.name}
						type="Base"
						art={{ front: suggestion.baseCard.frontArt, back: suggestion.baseCard.backArt }}
						class="h-12 w-17 shrink-0 bg-muted"
					/>
					<span class="text-sm">{suggestion.baseCard.name}</span>
				</div>
			{/if}
		</div>

		<DeckExportBar
			swudb={suggestion.swudb}
			deck={exportDeck}
			name={`${suggestion.leader} ${suggestion.base}`}
		/>
		<p class="text-xs text-muted-foreground">{m.suggestion_swudb_hint()}</p>
		{#if suggestion.unresolved.length > 0}
			<p class="text-xs text-warning">
				{m.suggestion_unresolved({ count: suggestion.unresolved.length })}
			</p>
		{/if}

		<!-- Main and sideboard side by side where there is room, like the card
			 tables below: they are read together. -->
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
			<div class="flex flex-col gap-3">
				<h3 class="text-sm font-semibold">
					{m.suggestion_main({ count: suggestion.mainCount })}
				</h3>
				<!-- Said only where the base moves it: a reader counting sixty cards
					 in a format of fifty would otherwise take it for a mistake. -->
				{#if suggestion.mainSize !== MAIN_DECK_SIZE}
					<p class="-mt-2 text-xs text-muted-foreground">
						{m.suggestion_main_size({ size: suggestion.mainSize })}
					</p>
				{/if}
				{#each groups as group (group.reason)}
					<div class="flex flex-col gap-1">
						<div class="flex items-baseline justify-between gap-2">
							<span class="text-xs font-medium">{group.title}</span>
							<span class="text-xs text-muted-foreground tabular-nums">{group.count}</span>
						</div>
						<span class="text-xs text-muted-foreground">{group.hint}</span>
						<ul class="flex flex-col divide-y divide-border/60">
							{#each group.slots as slot (slot.name)}
								{@render row(slot)}
							{/each}
						</ul>
					</div>
				{/each}
			</div>

			<div class="flex flex-col gap-3">
				<h3 class="text-sm font-semibold">
					{m.suggestion_side({ count: suggestion.sideCount })}
				</h3>
				{#if side.length === 0}
					<p class="text-xs text-muted-foreground">{m.suggestion_side_empty()}</p>
				{:else}
					<span class="text-xs text-muted-foreground">{m.suggestion_side_hint()}</span>
					<ul class="flex flex-col divide-y divide-border/60">
						{#each side as slot (slot.name)}
							{@render row(slot)}
						{/each}
					</ul>
				{/if}
			</div>
		</div>

		{@render extra?.()}
	</div>
</Card>
