<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath, leaderParts } from '$lib/archetype';
	import { cardArtState } from '$lib/cards.svelte';
	import { heatStyle } from '$lib/heat';
	import { formatCount, formatDate } from '$lib/utils';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import CardRows, { type CardFigure } from '$lib/components/home/CardRows.svelte';
	import WeekFlow from '$lib/components/meta/WeekFlow.svelte';
	import type { WeeklyReport } from '$lib/server/weekly';
	import { decimal, percent, signed } from '$lib/figures';

	/**
	 * One weekend of tournaments, read as what changed rather than as a table: every
	 * figure here is a difference against the week before, or something that had never
	 * happened until this week.
	 */
	let { report }: { report: WeeklyReport } = $props();

	type Archetype = WeeklyReport['archetypes'][number];
	type Shift = WeeklyReport['matchupShifts'][number];

	$effect(() => {
		cardArtState.load();
	});

	const weekHref = (week: string) => resolve('/(site)/(public)/weekly/[week]', { week });

	const ROWS = 4;
	const moved = $derived(report.archetypes.filter((deck) => (deck.metaDelta ?? 0) !== 0));
	const groups = $derived([
		{
			title: m.weekly_up(),
			tone: 'text-success',
			decks: moved
				.filter((deck) => (deck.metaDelta ?? 0) > 0)
				.sort((a, b) => (b.metaDelta ?? 0) - (a.metaDelta ?? 0))
				.slice(0, ROWS)
		},
		{
			title: m.weekly_down(),
			tone: 'text-destructive',
			decks: moved
				.filter((deck) => (deck.metaDelta ?? 0) < 0)
				.sort((a, b) => (a.metaDelta ?? 0) - (b.metaDelta ?? 0))
				.slice(0, ROWS)
		},
		{
			title: m.weekly_new(),
			tone: 'text-muted-foreground',
			decks: report.archetypes.filter((deck) => deck.isNew).slice(0, 2)
		}
	]);

	/** The shifts name their decks without a colour; the report's own list has it. */
	const aspects = $derived(
		Object.fromEntries(
			report.archetypes.map((deck) => [`${deck.leader}|${deck.base}`, deck.aspect])
		)
	);
	const aspectFor = (leader: string, base: string) => aspects[`${leader}|${base}`];

	/** A handful of matches moves a rate a lot and says little: the tint waits for them. */
	const TINT_PULL = 8;
	const tintOf = (shift: Shift) =>
		heatStyle((shift.winPercentage * shift.matches + 50 * TINT_PULL) / (shift.matches + TINT_PULL));

	const newCards = $derived(
		report.newCards.map((card): CardFigure => ({
			id: null,
			name: card.name,
			detail: card.decks === 1 ? m.weekly_in_one_deck() : m.weekly_in_decks({ decks: card.decks }),
			figure: ''
		}))
	);

	/** Next to a total only where there is a week before to compare it with. */
	const against = (now: number, before: number) =>
		before > 0 ? m.weekly_versus_last({ delta: signed(now - before, 0) }) : '';
</script>

{#snippet figure(label: string, value: number, detail = '')}
	<div class="flex min-w-0 flex-col">
		<dt class="text-[0.8125rem] text-muted-foreground">{label}</dt>
		<dd class="font-display text-2xl leading-7 font-semibold tabular-nums">
			{formatCount(value)}
		</dd>
		{#if detail}<dd class="text-xs text-muted-foreground tabular-nums">{detail}</dd>{/if}
	</div>
{/snippet}

{#snippet winnerRow(winner: WeeklyReport['winners'][number])}
	<li class="flex items-center gap-3 px-3 py-1.5 hover:bg-accent/40">
		<a href={archetypePath(winner.leader, winner.base)} class="flex min-w-0 flex-1 hover:underline">
			<DeckName leader={winner.leader} base={winner.base} aspect={winner.aspect} />
		</a>
		<span class="flex max-w-[50%] min-w-0 flex-col items-end leading-tight">
			<a
				class="max-w-full truncate text-sm font-medium hover:underline"
				href={resolve('/(site)/(public)/players/[id]', { id: String(winner.playerId) })}
			>
				{winner.playerName}
			</a>
			<a
				class="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums hover:underline"
				href={resolve('/(site)/(public)/tournaments/[id]', { id: String(winner.tournamentId) })}
			>
				<CountryFlag country={winner.country} class="h-3 w-4" />
				{m.weekly_players({ players: winner.players })}
			</a>
		</span>
	</li>
{/snippet}

{#snippet moverRow(deck: Archetype, tone: string)}
	<li>
		<a
			href={archetypePath(deck.leader, deck.base)}
			class="flex items-center gap-3 px-3 py-1.5 hover:bg-accent/40"
		>
			<DeckName
				leader={deck.leader}
				base={deck.base}
				aspect={deck.aspect}
				subtitle={false}
				class="flex-1"
			/>
			<span class="w-12 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
				{percent(deck.metaPercentage)}
			</span>
			<span class="w-12 shrink-0 text-right font-semibold tabular-nums {tone}">
				{deck.metaDelta === null || deck.isNew ? '' : signed(deck.metaDelta)}
			</span>
		</a>
	</li>
{/snippet}

{#snippet shiftRow(shift: Shift)}
	<li class="flex items-stretch gap-3 pl-3">
		<span class="flex min-w-0 flex-1 flex-col gap-1 py-2 sm:flex-row sm:items-center">
			<DeckName
				leader={shift.leader}
				base={shift.base}
				aspect={aspectFor(shift.leader, shift.base)}
				subtitle={false}
				size="sm"
				class="sm:flex-1"
			/>
			<span class="text-xs text-muted-foreground sm:px-1">{m.weekly_versus()}</span>
			<DeckName
				leader={shift.oppLeader}
				base={shift.oppBase}
				aspect={aspectFor(shift.oppLeader, shift.oppBase)}
				subtitle={false}
				size="sm"
				class="sm:flex-1"
			/>
		</span>
		<span
			class="flex shrink-0 flex-col items-end justify-center text-xs text-muted-foreground tabular-nums"
		>
			{m.weekly_shift_before({ win: decimal(shift.beforeWinPercentage, 0) })}
			<span>{m.weekly_over_matches({ matches: shift.matches })}</span>
		</span>
		<span
			class="flex w-14 shrink-0 items-center justify-center font-semibold tabular-nums"
			style={tintOf(shift)}
			title="{leaderParts(shift.leader).character}: {percent(shift.winPercentage)}"
		>
			{percent(shift.winPercentage, 0)}
		</span>
	</li>
{/snippet}

<div class="flex flex-col gap-6">
	<!-- The week is a place one can walk along, and each has an address of its own. -->
	<nav
		class="flex items-center gap-1 self-start rounded-md border border-border bg-card p-0.5"
		aria-label={m.weekly_navigation()}
	>
		<a
			class="flex size-9 items-center justify-center rounded-[5px] text-muted-foreground hover:bg-accent hover:text-foreground"
			href={weekHref(report.week.previous)}
			aria-label={m.weekly_previous()}
			title={m.weekly_previous()}
		>
			<ChevronLeft class="size-4" aria-hidden="true" />
		</a>
		<span class="px-2 text-sm font-medium tabular-nums">
			{formatDate(report.week.start)} – {formatDate(report.week.end)}
		</span>
		{#if report.week.next}
			<a
				class="flex size-9 items-center justify-center rounded-[5px] text-muted-foreground hover:bg-accent hover:text-foreground"
				href={weekHref(report.week.next)}
				aria-label={m.weekly_next()}
				title={m.weekly_next()}
			>
				<ChevronRight class="size-4" aria-hidden="true" />
			</a>
		{:else}
			<span class="flex size-9 items-center justify-center opacity-30">
				<ChevronRight class="size-4" aria-hidden="true" />
			</span>
		{/if}
	</nav>

	<dl class="grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-12">
		{@render figure(
			m.weekly_events(),
			report.totals.tournaments,
			against(report.totals.tournaments, report.previousTotals.tournaments)
		)}
		{@render figure(
			m.weekly_entries(),
			report.totals.entries,
			against(report.totals.entries, report.previousTotals.entries)
		)}
		{@render figure(m.meta_matches(), report.totals.matches)}
		{@render figure(m.weekly_archetypes(), report.totals.archetypes)}
	</dl>

	<div class="grid items-start gap-6 lg:grid-cols-2">
		{#if report.winners.length > 0}
			<section class="flex min-w-0 flex-col gap-2">
				<h2 class="font-display text-lg font-semibold">{m.weekly_winners()}</h2>
				<ul class="divide-y divide-border/60 rounded-lg border border-border bg-card">
					{#each report.winners as winner (winner.tournamentId)}{@render winnerRow(winner)}{/each}
				</ul>
			</section>
		{/if}

		<section class="flex min-w-0 flex-col gap-2">
			<h2 class="font-display text-lg font-semibold">{m.weekly_movers()}</h2>
			<div class="overflow-hidden rounded-lg border border-border bg-card">
				{#each groups as group (group.title)}
					{#if group.decks.length > 0}
						<div class="bg-muted px-3 py-1.5 text-[0.8125rem] font-medium text-muted-foreground">
							{group.title}
						</div>
						<ul class="divide-y divide-border/60">
							{#each group.decks as deck (`${deck.leader}|${deck.base}`)}
								{@render moverRow(deck, group.tone)}
							{/each}
						</ul>
					{/if}
				{/each}
				{#if groups.every((group) => group.decks.length === 0)}
					<p class="px-3 py-6 text-sm text-muted-foreground">{m.weekly_nothing()}</p>
				{/if}
			</div>
		</section>
	</div>

	<!-- The whole week under its headlines: the largest moves exist every week, and only
		 the full list can say whether it moved at all. -->
	<section class="flex flex-col gap-2">
		<h2 class="font-display text-lg font-semibold">{m.weekly_flow()}</h2>
		<WeekFlow archetypes={report.archetypes} />
	</section>

	<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
		{#if report.matchupShifts.length > 0}
			<section class="flex min-w-0 flex-col gap-2">
				<div>
					<h2 class="font-display text-lg font-semibold">{m.weekly_shifts()}</h2>
					<p class="text-sm text-pretty text-muted-foreground">{m.weekly_shifts_hint()}</p>
				</div>
				<ul
					class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card"
				>
					{#each report.matchupShifts as shift (shift.leader + shift.base + shift.oppLeader + shift.oppBase)}
						{@render shiftRow(shift)}
					{/each}
				</ul>
			</section>
		{/if}
		{#if newCards.length > 0}
			<section class="flex min-w-0 flex-col gap-2">
				<div>
					<h2 class="font-display text-lg font-semibold">{m.weekly_new_cards()}</h2>
					<p class="text-sm text-pretty text-muted-foreground">{m.weekly_new_cards_hint()}</p>
				</div>
				<CardRows groups={[{ title: '', cards: newCards }]} />
			</section>
		{/if}
	</div>
</div>
