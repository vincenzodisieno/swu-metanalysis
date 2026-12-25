<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { heatStyle } from '$lib/heat';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent } from '$lib/figures';

	type Matchup = Registry['meta.meta.deck_matchups']['types']['response']['data'][number];

	/**
	 * The matchups worth knowing before a round: the best and the worst, among the decks
	 * a reader will actually sit across from.
	 */
	interface Props {
		matchups: Matchup[];
	}

	let { matchups }: Props = $props();

	const SHOWN = 5;

	/**
	 * Only opponents with a real slice of the field: a terrible matchup against a deck
	 * one player brought once is a curiosity. In a scope too small for anybody to have a
	 * slice, whoever was met counts.
	 */
	const COMMON_SHARE = 1;
	const common = $derived.by(() => {
		const played = matchups.filter((row) => row.share >= COMMON_SHARE);
		return played.length >= SHOWN ? played : matchups;
	});

	const best = $derived(
		[...common]
			.filter((row) => row.expected > 50)
			.sort((a, b) => b.expected - a.expected)
			.slice(0, SHOWN)
	);
	const worst = $derived(
		[...common]
			.filter((row) => row.expected < 50)
			.sort((a, b) => a.expected - b.expected)
			.slice(0, SHOWN)
	);
</script>

{#snippet column(title: string, rows: Matchup[], none: string)}
	<section class="min-w-0">
		<h2 class="font-display text-lg font-semibold">{title}</h2>
		<ul
			class="mt-2 divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card"
		>
			{#each rows as row (row.label)}
				<li>
					<a
						href={archetypePath(row.leader, row.base)}
						class="flex items-stretch gap-3 pl-3 hover:bg-accent/40"
					>
						<DeckName
							leader={row.leader}
							base={row.base}
							aspect={row.aspect}
							subtitle={false}
							class="flex-1 py-1.5"
						/>
						<span
							class="flex shrink-0 flex-col items-end justify-center text-sm text-muted-foreground tabular-nums"
						>
							{row.wins}-{row.losses}{row.draws > 0 ? `-${row.draws}` : ''}
							<span class="text-xs">{m.archetype_of_field({ share: decimal(row.share) })}</span>
						</span>
						<span
							class="flex w-16 shrink-0 items-center justify-center text-base font-semibold tabular-nums"
							style={heatStyle(row.expected)}
						>
							{percent(row.expected, 0)}
						</span>
					</a>
				</li>
			{:else}
				<li class="px-3 py-4 text-sm text-muted-foreground">{none}</li>
			{/each}
		</ul>
	</section>
{/snippet}

<div class="grid gap-5 md:grid-cols-2">
	{@render column(m.deck_matchups_best(), best, m.deck_matchups_best_none())}
	{@render column(m.deck_matchups_worst(), worst, m.deck_matchups_worst_none())}
</div>
