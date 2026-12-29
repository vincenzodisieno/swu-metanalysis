<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { recordedHeatStyle } from '$lib/heat';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent } from '$lib/figures';

	type Verdict = NonNullable<
		Registry['decks.decks.analyze']['types']['response']['data']['verdict']
	>;

	/** The decks one is most likely to meet, with how the archetype has done against each. */
	let { opponents }: { opponents: Verdict['opponents'] } = $props();
</script>

<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
	{#each opponents as opponent (opponent.label)}
		<li>
			<a
				href={archetypePath(opponent.leader, opponent.base)}
				class="flex items-stretch gap-3 pl-3 hover:bg-accent/40"
			>
				<DeckName
					leader={opponent.leader}
					base={opponent.base}
					aspect={opponent.aspect}
					subtitle={false}
					class="flex-1 py-1.5"
				/>
				<span
					class="flex shrink-0 flex-col items-end justify-center text-sm leading-tight tabular-nums"
				>
					{m.archetype_of_field({ share: decimal(opponent.relevance) })}
					<span class="text-xs text-muted-foreground">
						{opponent.matches === 0
							? m.prepare_never_met()
							: m.meta_match_count({ count: opponent.matches })}
					</span>
				</span>
				<span
					class="flex w-16 shrink-0 items-center justify-center text-base font-semibold tabular-nums"
					style={opponent.winPercentage === null
						? ''
						: recordedHeatStyle(opponent.winPercentage, opponent.matches)}
				>
					{opponent.winPercentage === null ? '–' : percent(opponent.winPercentage, 0)}
				</span>
			</a>
		</li>
	{/each}
</ul>
