<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { confidenceFloor } from '$lib/confidence';
	import { formatCount } from '$lib/utils';
	import Button from '$lib/components/common/Button.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import { keyOf, type Candidate, type Deck } from './expected-field.svelte';
	import { percent, signed } from '$lib/figures';

	/** Every deck of the scope ranked against the expected field; a row opens that deck. */
	interface Props {
		candidates: Candidate[];
		loading: boolean;
		selected: Deck | null;
		onpick: (deck: Deck) => void;
	}

	let { candidates, loading, selected, onpick }: Props = $props();

	/** Read off the scope rather than fixed: see confidenceFloor. */
	const floor = $derived(
		confidenceFloor(
			candidates.map((deck) => deck.matches),
			2
		)
	);
	let showThin = $state(false);
	let showAll = $state(false);
	const ROWS = 20;

	const solid = $derived(candidates.filter((deck) => deck.matches >= floor));
	const listed = $derived(showThin ? candidates : solid);
	const shown = $derived(showAll ? listed : listed.slice(0, ROWS));

	const winTone = (value: number) =>
		value >= 52 ? 'text-success' : value <= 48 ? 'text-destructive' : '';
	const deltaTone = (value: number) =>
		value > 0.5 ? 'text-success' : value < -0.5 ? 'text-destructive' : 'text-muted-foreground';
</script>

<div class="overflow-hidden rounded-lg border border-border bg-card">
	<div
		class="flex h-9 items-center gap-3 bg-muted px-3 text-[0.8125rem] font-medium text-muted-foreground"
	>
		<span class="flex-1">{m.meta_deck()}</span>
		<span class="hidden w-20 text-right sm:block">{m.meta_matches()}</span>
		<span class="hidden w-20 text-right sm:block">{m.prepare_usual()}</span>
		<span class="w-14 text-right">{m.prepare_delta()}</span>
		<span class="w-16 text-right">{m.prepare_expected_short()}</span>
	</div>
	{#if loading}
		{#each { length: 10 }, row (row)}
			<div class="px-3 py-1.5"><Skeleton class="h-9 w-full" /></div>
		{/each}
	{:else}
		<ol class="divide-y divide-border/60">
			{#each shown as deck, index (keyOf(deck))}
				{@const active = selected !== null && keyOf(selected) === keyOf(deck)}
				<li>
					<button
						type="button"
						class="flex w-full items-center gap-3 px-3 py-1.5 text-left hover:bg-accent/40 {active
							? 'bg-primary/10'
							: ''}"
						aria-label={m.prepare_select({ deck: deck.label })}
						onclick={() => onpick(deck)}
					>
						<span
							class="hidden w-5 shrink-0 text-right text-sm text-muted-foreground tabular-nums sm:block"
						>
							{index + 1}
						</span>
						<DeckName leader={deck.leader} base={deck.base} aspect={deck.aspect} class="flex-1" />
						<span
							class="hidden w-20 shrink-0 text-right text-sm text-muted-foreground tabular-nums sm:block"
						>
							{formatCount(deck.matches)}
						</span>
						<span class="hidden w-20 shrink-0 text-right text-sm tabular-nums sm:block">
							{percent(deck.winPercentage)}
						</span>
						<span class="w-14 shrink-0 text-right text-sm tabular-nums {deltaTone(deck.delta)}">
							{signed(deck.delta)}
						</span>
						<span
							class="w-16 shrink-0 text-right font-semibold tabular-nums {winTone(
								deck.expectedPercentage
							)}"
						>
							{percent(deck.expectedPercentage)}
						</span>
					</button>
				</li>
			{/each}
		</ol>
	{/if}
</div>

<div class="flex flex-wrap gap-2">
	{#if !showAll && listed.length > ROWS}
		<Button variant="outline" size="sm" onclick={() => (showAll = true)}>
			{m.prepare_show_all({ count: listed.length })}
		</Button>
	{/if}
	{#if candidates.length > solid.length}
		<Button variant="ghost" size="sm" onclick={() => (showThin = !showThin)}>
			{showThin
				? m.prepare_hide_thin()
				: m.prepare_show_thin({ count: candidates.length - solid.length, floor })}
		</Button>
	{/if}
</div>
