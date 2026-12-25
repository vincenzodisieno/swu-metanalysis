<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { archetypePath, slug } from '$lib/archetype';
	import { heatStyle } from '$lib/heat';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import RoundsOdds from './RoundsOdds.svelte';
	import type { Registry } from '$api-registry/schema';
	import { decimal, percent, signed } from '$lib/figures';

	type Report = NonNullable<Registry['meta.meta.field_deck']['types']['response']['data']>;
	type Matchup = Report['matchups'][number];

	/** One deck against the expected field: what it should win, and which opponents decide it. */
	let { report }: { report: Report } = $props();

	const deck = $derived(report.deck);
	const toneOf = (value: number) =>
		value > 0.05 ? 'text-success' : value < -0.05 ? 'text-destructive' : 'text-muted-foreground';

	const cardsAgainst = (opponent: Matchup) =>
		`${archetypePath(deck.leader, deck.base)}?tab=cards&vs=${slug(opponent.leader)}--${slug(opponent.base)}`;

	const recordOf = (row: Matchup) =>
		row.matches === 0
			? m.prepare_never_met()
			: `${row.wins}-${row.losses}${row.draws > 0 ? `-${row.draws}` : ''}`;
</script>

<div class="flex flex-col gap-5">
	<div class="grid gap-5 rounded-lg border border-border bg-card p-4 md:grid-cols-[14rem_1fr]">
		<div class="flex flex-col gap-0.5">
			<span class="text-[0.8125rem] text-muted-foreground">{m.prepare_expected()}</span>
			<span class="font-display text-4xl font-semibold tabular-nums">
				{percent(deck.expectedPercentage)}
			</span>
			<span class="text-sm text-muted-foreground tabular-nums">
				<span class="font-medium {toneOf(deck.delta)}">{signed(deck.delta)}</span>
				{m.prepare_versus_usual({ usual: decimal(deck.winPercentage) })}
			</span>
		</div>
		<RoundsOdds winPercentage={deck.expectedPercentage} />
	</div>

	<div class="overflow-hidden rounded-lg border border-border bg-card">
		<div
			class="flex h-9 items-center gap-3 bg-muted pr-0 pl-3 text-[0.8125rem] font-medium text-muted-foreground"
		>
			<span class="flex-1">{m.prepare_opponent()}</span>
			<span class="hidden w-20 text-right sm:block">{m.meta_record()}</span>
			<span class="hidden w-14 text-right sm:block">{m.prepare_weight()}</span>
			<span class="w-14 text-right">{m.prepare_effect()}</span>
			<span class="w-16 text-center">{m.prepare_expected_matchup()}</span>
		</div>
		<ul class="divide-y divide-border/60">
			{#each report.matchups as row (row.label)}
				<li>
					<!-- To the cards that win this matchup: past knowing it is bad, what to do
						 about it is the next question. -->
					<!-- eslint-disable svelte/no-navigation-without-resolve -- cardsAgainst() resolves the route and appends the opponent as a query string -->
					<a
						href={cardsAgainst(row)}
						class="flex items-stretch gap-3 pl-3 hover:bg-accent/40"
						title={m.prepare_cards_against()}
					>
						<DeckName
							leader={row.leader}
							base={row.base}
							aspect={row.aspect}
							subtitle={false}
							class="flex-1 py-1.5"
						/>
						<span
							class="hidden w-20 shrink-0 items-center justify-end text-sm text-muted-foreground tabular-nums sm:flex"
						>
							{recordOf(row)}
						</span>
						<span
							class="hidden w-14 shrink-0 items-center justify-end text-sm tabular-nums sm:flex"
						>
							{percent(row.weight)}
						</span>
						<span
							class="flex w-14 shrink-0 items-center justify-end text-sm font-medium tabular-nums {toneOf(
								row.effect
							)}"
						>
							{signed(row.effect)}
						</span>
						<span
							class="flex w-16 shrink-0 items-center justify-center font-semibold tabular-nums"
							style={heatStyle(row.expectedPercentage)}
						>
							{percent(row.expectedPercentage, 0)}
						</span>
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</li>
			{/each}
			<li class="flex items-center gap-3 px-3 py-2.5 text-sm text-muted-foreground tabular-nums">
				<span class="flex-1">{m.prepare_rest_row()}</span>
				<span class="hidden w-14 text-right sm:block">{percent(report.rest.weight)}</span>
				<span class="w-14 text-right font-medium {toneOf(report.rest.effect)}">
					{signed(report.rest.effect)}
				</span>
				<span class="w-13"></span>
			</li>
		</ul>
	</div>
</div>
