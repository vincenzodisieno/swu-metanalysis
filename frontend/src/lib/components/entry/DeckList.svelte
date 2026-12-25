<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { cardParts } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import type { CardType } from '$lib/cards.svelte';
	import { slotArt, slotLabel, type Slot } from '$lib/deck-comparison';
	import { compareCards, GROUP_ORDER, groupOf, type GroupKey } from '$lib/deck-groups';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';

	/** Half a decklist, main or side: as lines to read, or as the cards laid out. */
	interface Props {
		title: string;
		slots: Slot[];
		total: number;
		view: 'list' | 'cards';
		/** Per card, how many of the archetype's lists side it too. */
		shares?: Map<string, number> | null;
		note?: string;
	}

	let { title, slots, total, view, shares = null, note }: Props = $props();

	const GROUP_LABEL: Record<GroupKey, string> = {
		ground: m.deck_group_ground(),
		space: m.deck_group_space(),
		event: m.deck_group_event(),
		upgrade: m.deck_group_upgrade(),
		other: m.deck_group_other()
	};

	const sorted = $derived([...slots].sort(compareCards));

	const groups = $derived.by(() => {
		const filled: { key: GroupKey; slots: Slot[]; count: number }[] = [];
		for (const key of GROUP_ORDER) {
			const cards = sorted.filter((slot) => groupOf(slot.card) === key);
			if (cards.length === 0) continue;
			filled.push({
				key,
				slots: cards,
				count: cards.reduce((sum, card) => sum + card.quantity, 0)
			});
		}
		return filled;
	});

	const hrefOf = (slot: Slot) =>
		slot.card ? resolve('/(site)/(public)/cards/[id]', { id: String(slot.card.id) }) : undefined;
</script>

{#snippet line(slot: Slot)}
	{@const parts = cardParts(slotLabel(slot))}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved in hrefOf -->
	<svelte:element
		this={slot.card ? 'a' : 'div'}
		href={hrefOf(slot)}
		class="flex items-center gap-2.5 px-3 py-1 hover:bg-accent/40"
	>
		<span class="w-4 shrink-0 text-center font-semibold tabular-nums">{slot.quantity}</span>
		<CardImage
			name={slotLabel(slot)}
			type={slot.card?.type as CardType | undefined}
			art={slotArt(slot)}
			shape="strip"
			class="h-8 w-14 shrink-0 rounded-[5px]"
			alt=""
		/>
		<CardName
			name={slotLabel(slot)}
			type={slot.card?.type as CardType | undefined}
			art={slotArt(slot)}
			class="flex-1 text-sm"
		>
			<span class="font-medium">{parts.character}</span>
			{#if parts.subtitle}
				<span class="text-muted-foreground">{parts.subtitle}</span>
			{/if}
		</CardName>
		{#if shares?.has(slot.name)}
			<span class="shrink-0 text-xs text-muted-foreground tabular-nums" title={m.deck_side_note()}>
				{Math.round(shares.get(slot.name) ?? 0)}%
			</span>
		{/if}
		<span class="flex shrink-0 gap-0.5">
			{#each slot.card?.aspects ?? [] as aspect, index (`${aspect}-${index}`)}
				<span class="size-1.5 rounded-full {aspectDot(aspect)}"></span>
			{/each}
		</span>
		<span
			class="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums"
			title={m.deck_cost_of_card()}
		>
			{slot.card?.cost ?? '—'}
		</span>
	</svelte:element>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/snippet}

<section class="flex flex-col gap-2">
	<div class="flex items-baseline justify-between gap-3">
		<h2 class="font-display text-lg font-semibold">{title}</h2>
		<span class="text-sm text-muted-foreground tabular-nums">
			{m.deck_cards_count({ count: total })}
		</span>
	</div>
	{#if note}<p class="text-sm text-muted-foreground">{note}</p>{/if}

	{#if view === 'list'}
		<!-- Columns and not a grid: the groups are of very different lengths, and in rows
			 the short ones leave holes the size of the long ones. -->
		<div class="gap-3 lg:columns-2">
			{#each groups as group (group.key)}
				<div
					class="mb-3 break-inside-avoid overflow-hidden rounded-lg border border-border bg-card last:mb-0"
				>
					<div
						class="flex justify-between bg-muted px-3 py-1.5 text-[0.8125rem] font-medium text-muted-foreground"
					>
						{GROUP_LABEL[group.key]}
						<span class="tabular-nums">{group.count}</span>
					</div>
					<ul class="divide-y divide-border/60">
						{#each group.slots as slot (slot.name)}
							<li>{@render line(slot)}</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	{:else}
		<ul class="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 xl:grid-cols-6">
			{#each sorted as slot (slot.name)}
				<li>
					<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved in hrefOf -->
					<svelte:element this={slot.card ? 'a' : 'div'} href={hrefOf(slot)} class="relative block">
						<CardImage
							name={slotLabel(slot)}
							type={slot.card?.type as CardType | undefined}
							art={slotArt(slot)}
							class="aspect-[5/7] w-full rounded-md"
						/>
						<span
							class="absolute right-1 bottom-1 flex h-7 min-w-7 items-center justify-center rounded-md bg-background/90 px-1.5 font-display text-base font-semibold tabular-nums"
						>
							{slot.quantity}
						</span>
					</svelte:element>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</li>
			{/each}
		</ul>
	{/if}
</section>
