<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Trophy from '@lucide/svelte/icons/trophy';
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot } from '$lib/aspects';
	import { archetypePath } from '$lib/archetype';
	import { cardArtState } from '$lib/cards.svelte';
	import { deckLabel, formatDate } from '$lib/utils';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import WeekFlow from '$lib/components/meta/WeekFlow.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import Explain from '$lib/components/common/Explain.svelte';
	import type { WeeklyReport } from '$lib/server/weekly';

	/**
	 * One weekend of tournaments, read as what changed rather than as a table.
	 *
	 * The standings answer "what is the meta"; this answers "what happened since
	 * you last looked", which is a different question and the only one worth
	 * coming back on a Monday for. Everything here is a difference against the
	 * week before, or something that had never happened until this week.
	 */
	interface Props {
		report: WeeklyReport;
	}

	let { report }: Props = $props();

	// Fetched once per session; without it every leader here draws as its own
	// name in a box.
	$effect(() => {
		cardArtState.load();
	});

	const weekHref = (week: string) => resolve('/(site)/(public)/weekly/[week]', { week });

	/** A signed number, because the whole page is about direction. */
	const signed = (value: number, digits = 1) => `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`;

	const deltaClass = (value: number) =>
		value > 0 ? 'text-success' : value < 0 ? 'text-destructive' : 'text-muted-foreground';

	const risers = $derived(
		report.archetypes
			.filter((deck) => deck.metaDelta !== null && deck.metaDelta > 0)
			.sort((a, b) => (b.metaDelta ?? 0) - (a.metaDelta ?? 0))
			.slice(0, 3)
	);

	const fallers = $derived(
		report.archetypes
			.filter((deck) => deck.metaDelta !== null && deck.metaDelta < 0)
			.sort((a, b) => (a.metaDelta ?? 0) - (b.metaDelta ?? 0))
			.slice(0, 3)
	);

	const newcomers = $derived(report.archetypes.filter((deck) => deck.isNew).slice(0, 3));

	const eventDelta = $derived(report.totals.tournaments - report.previousTotals.tournaments);
	const entryDelta = $derived(report.totals.entries - report.previousTotals.entries);
</script>

{#snippet figure(label: string, value: string, hint: string)}
	<div class="flex min-w-0 flex-col">
		<span class="truncate text-xs text-muted-foreground">{label}</span>
		<span class="text-lg font-semibold tabular-nums">{value}</span>
		<span class="truncate text-xs text-muted-foreground">{hint}</span>
	</div>
{/snippet}

<!-- Leader over base rather than "leader · base" on one line: at 390px the one
	 line truncated at the dot, so every row named a leader and hid the half that
	 says which deck it is. -->
{#snippet side(leader: string, base: string, opposing: boolean)}
	<span class="flex min-w-0 items-center gap-2">
		<CardImage name={leader} type="Leader" class="h-8 w-12 shrink-0 rounded bg-muted" />
		<span class="flex min-w-0 flex-col leading-tight">
			<span class="truncate {opposing ? 'text-muted-foreground' : 'font-medium'}" title={leader}>
				{opposing ? m.weekly_against({ deck: leader }) : leader}
			</span>
			<span class="truncate text-xs text-muted-foreground" title={base}>{base}</span>
		</span>
	</span>
{/snippet}

{#snippet movers(title: string, decks: typeof report.archetypes)}
	<div class="flex min-w-0 flex-col gap-2">
		<h3 class="text-sm font-semibold">{title}</h3>
		{#if decks.length === 0}
			<p class="text-sm text-muted-foreground">{m.weekly_nothing()}</p>
		{:else}
			<ul class="flex flex-col gap-1.5">
				{#each decks as deck (deck.leader + deck.base)}
					<!-- The figures under the name, not beside it: these three columns are
						 a third of a card wide each, and a name and a number competing for
						 that space left both of them truncated. -->
					<li class="text-sm">
						<!-- eslint-disable svelte/no-navigation-without-resolve -- archetypePath resolves the route and appends the pair -->
						<a
							href={archetypePath(deck.leader, deck.base)}
							class="flex min-h-8 min-w-0 items-center gap-2 py-0.5 hover:underline"
						>
							<CardImage
								name={deck.leader}
								type="Leader"
								class="h-10 w-15 shrink-0 rounded bg-muted"
							/>
							<span class="flex min-w-0 flex-col leading-tight">
								<span class="flex min-w-0 items-center gap-1.5">
									<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
									<span class="truncate">{deckLabel(deck.leader, deck.base)}</span>
								</span>
								<span class="tabular-nums">
									{#if deck.metaDelta === null}
										<span class="text-xs text-muted-foreground">{m.weekly_first_time()}</span>
									{:else}
										<span class={deltaClass(deck.metaDelta)}>{signed(deck.metaDelta)}</span>
									{/if}
									<span class="text-xs text-muted-foreground">
										{m.weekly_share_now({ share: deck.metaPercentage.toFixed(1) })}
									</span>
								</span>
							</span>
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</li>
				{/each}
			</ul>
		{/if}
	</div>
{/snippet}

<div class="flex flex-col gap-5">
	<!-- The week is a place you can walk along: last week is one click, and the
		 address of each is its own. -->
	<nav class="flex flex-wrap items-center gap-2" aria-label={m.weekly_navigation()}>
		<a
			class="inline-flex min-h-8 items-center gap-1.5 text-sm text-primary hover:underline"
			href={weekHref(report.week.previous)}
		>
			<ArrowLeft class="size-4 shrink-0" aria-hidden="true" />
			{m.weekly_previous()}
		</a>
		{#if report.week.next}
			<a
				class="inline-flex min-h-8 items-center gap-1.5 text-sm text-primary hover:underline"
				href={weekHref(report.week.next)}
			>
				{m.weekly_next()}
				<ArrowRight class="size-4 shrink-0" aria-hidden="true" />
			</a>
		{/if}
	</nav>

	<Card>
		<div class="flex flex-col gap-4">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h2 class="text-lg font-semibold">
					{m.weekly_week_of({ weekend: formatDate(report.week.weekend) })}
				</h2>
				<span class="text-xs text-muted-foreground">
					{formatDate(report.week.start)} – {formatDate(report.week.end)}
				</span>
			</div>

			<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
				{@render figure(
					m.weekly_events(),
					String(report.totals.tournaments),
					report.previousTotals.tournaments > 0
						? m.weekly_versus_last({ delta: signed(eventDelta, 0) })
						: m.weekly_no_last_week()
				)}
				{@render figure(
					m.weekly_entries(),
					String(report.totals.entries),
					report.previousTotals.entries > 0
						? m.weekly_versus_last({ delta: signed(entryDelta, 0) })
						: m.weekly_no_last_week()
				)}
				{@render figure(m.meta_matches(), String(report.totals.matches), m.weekly_matches_hint())}
				{@render figure(
					m.weekly_archetypes(),
					String(report.totals.archetypes),
					m.weekly_archetypes_hint({ shown: report.archetypes.length })
				)}
			</div>
		</div>
	</Card>

	{#if report.winners.length > 0}
		<Card>
			<div class="flex flex-col gap-3">
				<h2 class="flex items-center gap-2 text-base font-semibold">
					<Trophy class="size-4 shrink-0" aria-hidden="true" />
					{m.weekly_winners()}
				</h2>
				<ul class="flex flex-col divide-y divide-border">
					{#each report.winners as winner (winner.tournamentId)}
						<li class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
							<CardImage
								name={winner.leader}
								type="Leader"
								class="h-10 w-15 shrink-0 rounded bg-muted"
							/>
							<!-- Each of the three is its own destination, so each is its own
								 target: stacked at the height of their text they were three
								 16px rows a thumb had to choose between. -->
							<div class="flex min-w-0 flex-1 flex-col">
								<a
									class="inline-flex min-h-8 items-center truncate font-medium hover:underline"
									href={resolve('/(site)/(public)/players/[id]', {
										id: String(winner.playerId)
									})}
								>
									{winner.playerName}
								</a>
								<!-- eslint-disable svelte/no-navigation-without-resolve -- archetypePath resolves the route and appends the pair -->
								<a
									class="inline-flex min-h-8 min-w-0 items-center gap-1.5 text-xs text-muted-foreground hover:underline"
									href={archetypePath(winner.leader, winner.base)}
								>
									<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(winner.aspect)}"></span>
									<span class="truncate">{deckLabel(winner.leader, winner.base)}</span>
								</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							</div>
							<a
								class="inline-flex min-h-8 shrink-0 items-center gap-2 text-xs text-muted-foreground hover:underline"
								href={resolve('/(site)/(public)/tournaments/[id]', {
									id: String(winner.tournamentId)
								})}
							>
								<CountryFlag country={winner.country} />
								<span class="tabular-nums">{m.weekly_players({ players: winner.players })}</span>
							</a>
						</li>
					{/each}
				</ul>
			</div>
		</Card>
	{/if}

	<Card>
		<div class="flex flex-col gap-4">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h2 class="text-base font-semibold">{m.weekly_movers()}</h2>
				<Explain topic="share" label={m.meta_share()} note={m.method_share_p1()} />
			</div>
			<p class="text-xs text-muted-foreground">{m.weekly_movers_hint()}</p>
			<div class="grid gap-5 sm:grid-cols-3">
				{@render movers(m.weekly_up(), risers)}
				{@render movers(m.weekly_down(), fallers)}
				{@render movers(m.weekly_new(), newcomers)}
			</div>
		</div>
	</Card>

	<!-- The whole week under the headline: the movers panel names three each way,
		 which is a headline and not an answer to "did anything move". -->
	<Card>
		<div class="flex flex-col gap-3">
			<div class="flex flex-wrap items-baseline justify-between gap-2">
				<h2 class="text-base font-semibold">{m.weekly_flow()}</h2>
				<Explain topic="share" label={m.meta_share()} note={m.method_share_p1()} />
			</div>
			<p class="text-xs text-muted-foreground">{m.weekly_flow_hint()}</p>
			<WeekFlow archetypes={report.archetypes} />
		</div>
	</Card>

	{#if report.matchupShifts.length > 0}
		<Card>
			<div class="flex flex-col gap-3">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h2 class="text-base font-semibold">{m.weekly_shifts()}</h2>
					<Explain
						topic="matchups"
						label={m.method_topic_matchups()}
						note={m.method_matchups_p1()}
					/>
				</div>
				<p class="text-xs text-muted-foreground">{m.weekly_shifts_hint()}</p>
				<ul class="flex flex-col divide-y divide-border">
					{#each report.matchupShifts as shift (shift.leader + shift.base + shift.oppLeader + shift.oppBase)}
						<!-- The two decks stack, the figures never do: written as one wrapping
							 line, a long pair of names pushed "47% -> 92%" onto a line of its
							 own and the reader had to find which row it belonged to. -->
						<li class="flex items-center justify-between gap-3 py-2 text-sm">
							<span class="flex min-w-0 flex-col gap-1">
								{@render side(shift.leader, shift.base, false)}
								{@render side(shift.oppLeader, shift.oppBase, true)}
							</span>
							<span class="flex shrink-0 flex-col items-end leading-tight tabular-nums">
								<span class="whitespace-nowrap">
									<span class="text-muted-foreground">
										{shift.beforeWinPercentage.toFixed(0)}%
									</span>
									<span class={deltaClass(shift.delta)}>
										&rarr; {shift.winPercentage.toFixed(0)}%
									</span>
								</span>
								<span class="text-xs whitespace-nowrap text-muted-foreground">
									{m.weekly_over_matches({ matches: shift.matches })}
								</span>
							</span>
						</li>
					{/each}
				</ul>
			</div>
		</Card>
	{/if}

	{#if report.newCards.length > 0}
		<Card>
			<div class="flex flex-col gap-3">
				<h2 class="text-base font-semibold">{m.weekly_new_cards()}</h2>
				<p class="text-xs text-muted-foreground">{m.weekly_new_cards_hint()}</p>
				<!-- A grid, not a wrapping row: the tiles are as wide as the card names
					 inside them, so wrapped they packed four on one line and three on the
					 next, and nothing lined up with anything. Fixed columns give the list
					 the shape a list of names should have. -->
				<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
					{#each report.newCards as card (card.name)}
						<li class="flex min-w-0 items-center gap-2 text-sm">
							<CardImage name={card.name} class="h-20 w-15 shrink-0 rounded bg-muted" />
							<span class="flex min-w-0 flex-col leading-tight">
								<CardName name={card.name} />
								<span class="text-xs text-muted-foreground tabular-nums">
									{m.weekly_in_decks({ decks: card.decks })}
								</span>
							</span>
						</li>
					{/each}
				</ul>
			</div>
		</Card>
	{/if}
</div>
