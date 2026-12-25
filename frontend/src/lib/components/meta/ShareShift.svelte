<script lang="ts" module>
	export type ShiftedDeck = {
		leader: string;
		base: string;
		aspect?: string | null;
		/** Null where the deck was not brought on that side at all. */
		before: number | null;
		after: number | null;
		delta: number;
		/** The win rate's own move; left out where nobody asked for it. */
		winBefore?: number | null;
		winAfter?: number | null;
	};
</script>

<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import Button from '$lib/components/common/Button.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import { percent, signed } from '$lib/figures';

	/**
	 * How far each deck's share moved between two readings of the archive.
	 *
	 * The bar grows from the middle: one starting at zero would point the same way for a
	 * deck that halved and one that doubled.
	 */
	interface Props {
		decks: ShiftedDeck[];
		beforeLabel: string;
		afterLabel: string;
		rows?: number;
	}

	let { decks, beforeLabel, afterLabel, rows = 20 }: Props = $props();

	let showAll = $state(false);
	const shown = $derived(showAll ? decks : decks.slice(0, rows));

	const peak = $derived(Math.max(...decks.map((deck) => Math.abs(deck.delta)), 1));
	const withWins = $derived(decks.some((deck) => deck.winAfter !== undefined));

	/** Under half a tenth it is printed as zero, and a zero is not a direction. */
	function toneOf(delta: number): string {
		if (Math.abs(delta) < 0.05) return 'text-muted-foreground';
		return delta > 0 ? 'text-success' : 'text-destructive';
	}
</script>

{#snippet moveBar(delta: number)}
	{@const width = (Math.abs(delta) / peak) * 50}
	<span class="relative hidden h-2 flex-1 rounded-full bg-muted md:block" aria-hidden="true">
		<span class="absolute inset-y-0 left-1/2 w-px bg-border"></span>
		<span
			class="absolute inset-y-0 {delta >= 0
				? 'left-1/2 rounded-r-full bg-success'
				: 'right-1/2 rounded-l-full bg-destructive'}"
			style="width: {width}%"
		></span>
	</span>
{/snippet}

<div class="flex flex-col gap-3">
	<div class="overflow-hidden rounded-lg border border-border bg-card">
		<div
			class="flex h-9 items-center gap-2 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground sm:gap-3"
		>
			<span class="min-w-0 flex-1 md:w-64 md:flex-none">{m.meta_deck()}</span>
			<span class="hidden flex-1 md:block"></span>
			<span class="w-11 shrink-0 truncate text-right sm:w-14">{beforeLabel}</span>
			<span class="w-11 shrink-0 truncate text-right sm:w-14">{afterLabel}</span>
			<span class="w-10 shrink-0 text-right sm:w-12">{m.compare_gap()}</span>
			{#if withWins}
				<span class="hidden w-36 shrink-0 text-right sm:block">{m.meta_win_rate()}</span>
			{/if}
		</div>
		<ul class="divide-y divide-border/60">
			{#each shown as deck (`${deck.leader}|${deck.base}`)}
				{@const href = deck.leader && deck.base ? archetypePath(deck.leader, deck.base) : undefined}
				<li>
					<svelte:element
						this={href ? 'a' : 'div'}
						{href}
						class="flex items-center gap-2 px-3 py-1.5 text-[0.95rem] tabular-nums sm:gap-3 {href
							? 'hover:bg-accent/40'
							: ''}"
					>
						<DeckName
							leader={deck.leader}
							base={deck.base}
							aspect={deck.aspect}
							subtitle={false}
							class="flex-1 md:w-64 md:flex-none"
						/>
						{@render moveBar(deck.delta)}
						<span class="w-11 shrink-0 text-right text-muted-foreground sm:w-14">
							{percent(deck.before)}
						</span>
						<span class="w-11 shrink-0 text-right font-medium sm:w-14">{percent(deck.after)}</span>
						<span class="w-10 shrink-0 text-right font-semibold sm:w-12 {toneOf(deck.delta)}">
							{signed(deck.delta)}
						</span>
						{#if withWins}
							<!-- A deck that moved because it got better and one everybody copied look
								 the same in the share alone. -->
							<span class="hidden w-36 shrink-0 text-right text-sm text-muted-foreground sm:block">
								{m.compare_wins({ before: percent(deck.winBefore), after: percent(deck.winAfter) })}
							</span>
						{/if}
					</svelte:element>
				</li>
			{:else}
				<li class="px-3 py-8 text-muted-foreground">{m.common_no_results()}</li>
			{/each}
		</ul>
	</div>
	{#if shown.length < decks.length}
		<div>
			<Button variant="outline" size="sm" onclick={() => (showAll = true)}>
				{m.compare_show_all({ count: decks.length })}
			</Button>
		</div>
	{/if}
</div>
