<script lang="ts">
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { archetypePath } from '$lib/archetype';
	import { deckLabel } from '$lib/utils';
	import type { CardType } from '$lib/cards.svelte';
	import type { Registry } from '$api-registry/schema';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import DeckExportBar from '$lib/components/decks/DeckExportBar.svelte';
	import CollectionCoverage from '$lib/components/decks/CollectionCoverage.svelte';

	type Analysis = Registry['decks.decks.analyze']['types']['response']['data'];
	type Slot = Analysis['main'][number];

	/** `name` is what the list is called, for the export file and the wishlist. */
	let { analysis, name }: { analysis: Analysis; name: string } = $props();

	const PROBLEM: Record<string, () => string> = {
		no_leader: m.deck_problem_no_leader,
		no_base: m.deck_problem_no_base,
		main_short: () => m.deck_problem_main_short({ size: analysis.mainSize }),
		too_many_copies: m.deck_problem_too_many_copies,
		unresolved: m.deck_problem_unresolved
	};

	const STANDING: Record<string, { label: () => string; class: string }> = {
		pillar: { label: m.deck_standing_pillar, class: 'border-primary/50 text-primary' },
		common: { label: m.deck_standing_common, class: 'border-border text-foreground' },
		rare: { label: m.deck_standing_rare, class: 'border-warning/50 text-warning' },
		unplayed: { label: m.deck_standing_unplayed, class: 'border-destructive/50 text-destructive' }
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
			name={slot.name}
			type={slot.card?.type as CardType | undefined}
			art={slot.card ? { front: slot.card.frontArt, back: slot.card.backArt } : null}
			class="h-12 w-9 shrink-0 bg-muted"
		/>
		<span class="flex min-w-0 flex-1 flex-col leading-tight">
			{#if slot.card}
				<a
					href={resolve('/(site)/(public)/cards/[id]', { id: String(slot.card.id) })}
					class="min-w-0 truncate text-sm hover:underline"
				>
					<CardName
						name={slot.name}
						type={slot.card.type as CardType | undefined}
						art={{ front: slot.card.frontArt, back: slot.card.backArt }}
					/>
				</a>
			{:else}
				<span class="truncate text-sm text-destructive" title={m.deck_problem_unresolved()}>
					{slot.name}
				</span>
			{/if}
			{#if slot.standing}
				<span class="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
					<span class="rounded border px-1 text-[0.7rem] {STANDING[slot.standing].class}">
						{STANDING[slot.standing].label()}
					</span>
					{#if slot.inclusion !== null && slot.standing !== 'unplayed'}
						<span class="tabular-nums">
							{m.suggestion_inclusion({ percent: Math.round(slot.inclusion) })}
						</span>
					{/if}
					{#if slot.typical !== null && slot.typical !== slot.quantity}
						<span class="tabular-nums">{m.deck_typical({ count: slot.typical })}</span>
					{/if}
				</span>
			{/if}
		</span>
		{#if slot.edge !== null}
			<span
				class="shrink-0 text-xs tabular-nums {edgeClass(slot.edge)}"
				title={m.suggestion_edge_hint()}
			>
				{slot.edge >= 0 ? '+' : ''}{slot.edge.toFixed(1)}
			</span>
		{/if}
	</li>
{/snippet}

<div class="flex flex-col gap-5">
	<Card>
		<div class="flex flex-col gap-4">
			<div class="flex flex-wrap items-center gap-4">
				{#if analysis.leader}
					<div class="flex items-center gap-2">
						<CardImage
							name={analysis.leader.name}
							type="Leader"
							art={analysis.leader.card
								? { front: analysis.leader.card.frontArt, back: analysis.leader.card.backArt }
								: null}
							class="h-14 w-20 shrink-0 bg-muted"
						/>
						<span class="text-sm font-medium">{analysis.leader.name}</span>
					</div>
				{/if}
				{#if analysis.base}
					<div class="flex items-center gap-2">
						<CardImage
							name={analysis.base.name}
							type="Base"
							art={analysis.base.card
								? { front: analysis.base.card.frontArt, back: analysis.base.card.backArt }
								: null}
							class="h-14 w-20 shrink-0 bg-muted"
						/>
						<span class="text-sm">{analysis.base.name}</span>
					</div>
				{/if}
			</div>

			<!-- Which archetype this is and how much of it there is to compare with:
				 every badge below is read against that many lists. -->
			{#if analysis.archetype}
				<p class="text-sm">
					{m.deck_archetype_found({ decks: analysis.archetype.decks })}
					<a
						href={archetypePath(analysis.archetype.leader, analysis.archetype.base)}
						class="font-medium text-primary hover:underline"
					>
						{deckLabel(analysis.archetype.leader, analysis.archetype.base)}
					</a>
					· {m.deck_archetype_win({ win: analysis.archetype.winPercentage.toFixed(1) })}
				</p>
				{#if analysis.archetype.widenedTo}
					<p class="text-sm text-warning">
						{m.deck_archetype_widened({ set: analysis.archetype.widenedTo })}
					</p>
				{/if}
			{:else}
				<p class="text-sm text-muted-foreground">{m.deck_archetype_missing()}</p>
			{/if}

			{#if analysis.problems.length > 0}
				<ul class="flex flex-col gap-1">
					{#each analysis.problems as problem (problem)}
						<li class="inline-flex items-center gap-1.5 text-sm text-warning">
							<TriangleAlert class="size-4 shrink-0" aria-hidden="true" />
							{PROBLEM[problem]?.() ?? problem}
						</li>
					{/each}
				</ul>
			{/if}

			<DeckExportBar swudb={analysis.swudb} deck={exportDeck} {name} />
		</div>
	</Card>

	<div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
		<Card>
			{#snippet header()}
				<h2 class="text-base font-semibold">
					{m.suggestion_main({ count: analysis.mainCount })}
				</h2>
				{#if analysis.archetype}
					<p class="text-xs text-muted-foreground">{m.deck_standing_hint()}</p>
				{/if}
			{/snippet}
			<ul class="flex flex-col divide-y divide-border/60">
				{#each main as slot (slot.name)}
					{@render row(slot)}
				{/each}
			</ul>
		</Card>

		<div class="flex flex-col gap-5">
			{#if side.length > 0}
				<Card>
					{#snippet header()}
						<h2 class="text-base font-semibold">
							{m.suggestion_side({ count: analysis.sideCount })}
						</h2>
					{/snippet}
					<ul class="flex flex-col divide-y divide-border/60">
						{#each side as slot (slot.name)}
							{@render row(slot)}
						{/each}
					</ul>
				</Card>
			{/if}

			{#if analysis.missingPillars.length > 0}
				<Card>
					{#snippet header()}
						<h2 class="text-base font-semibold">{m.deck_missing_pillars()}</h2>
						<p class="text-xs text-muted-foreground">{m.deck_missing_pillars_hint()}</p>
					{/snippet}
					<ul class="flex flex-col divide-y divide-border/60">
						{#each analysis.missingPillars as pillar (pillar.name)}
							<li class="flex items-center justify-between gap-3 py-1.5 text-sm">
								<CardName
									name={pillar.name}
									art={pillar.card
										? { front: pillar.card.frontArt, back: pillar.card.backArt }
										: null}
								/>
								<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
									{m.suggestion_inclusion({ percent: Math.round(pillar.inclusion) })}
									· {m.deck_typical({ count: pillar.typical })}
								</span>
							</li>
						{/each}
					</ul>
				</Card>
			{/if}

			{#if analysis.matchups && (analysis.matchups.best.length > 0 || analysis.matchups.worst.length > 0)}
				<Card>
					{#snippet header()}
						<h2 class="text-base font-semibold">{m.deck_matchups_title()}</h2>
						<p class="text-xs text-muted-foreground">{m.import_matchups_hint()}</p>
					{/snippet}
					<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
						{#each [{ title: m.deck_matchups_best(), rows: analysis.matchups.best }, { title: m.deck_matchups_worst(), rows: analysis.matchups.worst }] as group (group.title)}
							<div class="flex flex-col gap-1">
								<span class="text-xs font-medium">{group.title}</span>
								<ul class="flex flex-col divide-y divide-border/60">
									{#each group.rows as matchup (matchup.label)}
										<li class="flex items-center justify-between gap-2 py-1 text-sm">
											<a
												href={archetypePath(matchup.leader, matchup.base)}
												class="min-w-0 truncate hover:underline"
											>
												{deckLabel(matchup.leader, matchup.base)}
											</a>
											<span class="shrink-0 text-xs tabular-nums">
												{matchup.winPercentage.toFixed(0)}%
												<span class="text-muted-foreground">· {matchup.matches}</span>
											</span>
										</li>
									{/each}
								</ul>
							</div>
						{/each}
					</div>
				</Card>
			{/if}
		</div>
	</div>

	<Card>
		<CollectionCoverage cards={coverageCards} source={name} />
	</Card>
</div>
