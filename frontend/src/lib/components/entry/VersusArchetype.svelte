<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import CardRows, { type CardFigure } from '$lib/components/home/CardRows.svelte';
	import type { ComparedCard, Comparison, Entry } from '$lib/deck-comparison';

	/** What this list does that the other lists of its archetype do not. */
	interface Props {
		entry: Entry;
		/** Null where it is the only list of its archetype in the set. */
		comparison: Comparison | null;
	}

	let { entry, comparison }: Props = $props();

	/**
	 * The extremes of each side: a list can hold thirty cards its archetype mostly leaves
	 * out, and thirty rows are a second decklist rather than a comparison.
	 */
	const ROWS = 6;

	function groupOf(label: string, cards: ComparedCard[], figure: (card: ComparedCard) => string) {
		const hidden = cards.length - ROWS;
		const title = hidden > 0 ? `${label} · ${m.deck_vs_more({ count: hidden })}` : label;
		const rows = cards.slice(0, ROWS).map((card): CardFigure => ({
			id: card.id,
			name: card.name,
			type: card.type,
			art: card.art,
			detail:
				card.share === 0
					? m.deck_vs_only_this()
					: m.deck_vs_inclusion({ percent: Math.round(card.share) }),
			figure: figure(card)
		}));
		return { title, cards: rows };
	}

	const groups = $derived(
		comparison
			? [
					groupOf(m.deck_vs_own(), comparison.own, () => ''),
					groupOf(m.deck_vs_copies(), comparison.copies, (card) =>
						m.deck_vs_copies_value({ mine: card.mine ?? 0, theirs: card.theirs ?? 0 })
					),
					groupOf(m.deck_vs_missing(), comparison.missing, () => '')
				]
			: []
	);
</script>

<section class="flex flex-col gap-2">
	<div>
		<h2 class="font-display text-lg font-semibold">{m.deck_vs_title()}</h2>
		<p class="text-sm text-pretty text-muted-foreground">
			{comparison
				? m.deck_vs_scope_set({
						decks: comparison.decks,
						set: entry.tournament.set,
						format: entry.tournament.format ?? ''
					})
				: m.deck_vs_alone({ set: entry.tournament.set })}
		</p>
	</div>
	{#if comparison}
		<CardRows {groups} empty={m.deck_vs_none()} />
	{/if}
</section>
