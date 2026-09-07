<script lang="ts">
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Trophy from '@lucide/svelte/icons/trophy';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { aspectDot } from '$lib/aspects';
	import { archetypePath } from '$lib/archetype';
	import { formatDate, formatDateTime } from '$lib/utils';
	import { encodeListQuery } from '$shared/list_query';
	import { previousWeek, weekEnd, weekendOf, weekStart } from '$shared/weeks';
	import type { ListQueryState } from '$lib/list-query.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import type { Registry } from '$api-registry/schema';

	type Coverage = Registry['meta.meta.coverage']['types']['response']['data'];
	type Pulse = Registry['weeks.weekly.pulse']['types']['response']['data'];

	/**
	 * The weekend as it fills up, rather than after it has closed.
	 *
	 * The weekly report is written about a week that is over; between Saturday
	 * morning and Monday's report there is nothing on the site that says what is
	 * already in. This is that: what has arrived, who has already won something,
	 * and what is on top so far - plus when the importer last ran, which is the
	 * figure that tells a reader whether "3 tournaments" means the weekend is
	 * quiet or that the archive has not caught up yet.
	 *
	 * Two sources, because they answer two different questions: coverage knows
	 * how complete the archive is, the pulse knows what is in it. Refreshed
	 * together on a timer, and only while the tab is being looked at - a poll
	 * running in a background tab all week is a poll nobody reads.
	 *
	 * How fast any of it can actually change is set by how often the importer
	 * runs, not by this interval - see A10.4 in the plan.
	 */
	interface Props {
		/** The reader's own scope, which the tile narrows to the weekend itself. */
		query: ListQueryState;
		/** What the server already fetched, where it built the document. */
		initial: Coverage | null;
		initialPulse: Pulse | null;
	}

	let { query, initial, initialPulse }: Props = $props();

	/**
	 * The weekend a reader means by "this weekend", which is not always the one
	 * in the week they are standing in.
	 *
	 * A week runs Monday to Sunday and holds its weekend at the end, so from
	 * Tuesday to Friday the current week's weekend has not happened yet and the
	 * tile would say "nothing on record" for four days running. On those days the
	 * weekend anybody is asking about is the one just gone. Monday belongs to the
	 * new week by the same rule and is still the day the importer is catching up
	 * on the old one, so it looks back and stays live.
	 *
	 * Computed here rather than handed down, so the tile keeps working when the
	 * load hands back nothing on a client-side navigation - see buildsDocument.
	 */
	const today = new Date().toISOString().slice(0, 10);
	const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
	const underway = weekday === 6 || weekday === 0;
	const week = underway ? today : previousWeek(today);
	const weekend = weekendOf(week);

	/** Live from the Saturday to the Monday: the days the archive is filling in. */
	const live = underway || weekday === 1;

	/*
	 * Narrowed to the weekend's days and to nothing else: a weekend fills up
	 * across a set boundary as readily as inside one, and carrying the scope's
	 * set filter into it would empty the tile on the first Saturday of every
	 * release. The pulse takes the week as its own parameter, so its scope must
	 * carry no days at all - two date filters would intersect into nothing.
	 */
	const scopeFilters = $derived(
		query.filters.filter((filter) => filter.field !== 'date' && filter.field !== 'set')
	);
	const scopeQ = $derived(encodeListQuery({ filters: scopeFilters, sort: [] }));
	const weekendQ = $derived(
		encodeListQuery({
			filters: [
				...scopeFilters,
				{
					field: 'date',
					operator: 'between' as const,
					value: [weekStart(week), weekEnd(week)]
				}
			],
			sort: []
		})
	);

	/** Five minutes: the importer's own cadence is coarser than this by far. */
	const REFRESH_MS = 5 * 60 * 1000;

	/** Enough to see which events are still short without becoming a list page. */
	const SHOWN = 3;

	/** Three winners: the tile is a headline, the report is the page. */
	const WINNERS = 3;

	/*
	 * What the timer has fetched, if anything, layered over what the server sent.
	 * Seeding the state from the props instead would freeze the tile on the first
	 * answer it was ever given, and a reload would not move it.
	 */
	let fetchedCoverage = $state<Coverage | null>(null);
	let fetchedPulse = $state<Pulse | null>(null);
	const report = $derived(fetchedCoverage ?? initial);
	const pulse = $derived(fetchedPulse ?? initialPulse);

	type Answer = Awaited<ReturnType<typeof ask>>;

	const ask = () =>
		Promise.all([
			api.request('meta.meta.coverage', { query: { q: weekendQ } }).safe(),
			api.request('weeks.weekly.pulse', { query: { q: scopeQ, week } }).safe()
		]);

	function apply([[coverage, coverageError], [beat, beatError]]: Answer) {
		if (!coverageError) fetchedCoverage = coverage.data as Coverage;
		if (!beatError) fetchedPulse = beat.data as Pulse;
	}

	/*
	 * Asked once for each scope, and immediately when the server handed nothing
	 * over - which is every client-side navigation. Without this the tile would
	 * sit there claiming the weekend was empty, which is the one thing it must
	 * never say wrongly.
	 */
	$effect(() => {
		// Read so the effect re-runs when the reader's scope moves.
		void weekendQ;
		let current = true;

		void ask().then((answer) => {
			// The scope moved while this was in flight; the newer ask owns the state.
			if (current) apply(answer);
		});

		return () => {
			current = false;
		};
	});

	$effect(() => {
		if (!live) return;

		const timer = setInterval(() => {
			if (document.hidden) return;
			void ask().then(apply);
		}, REFRESH_MS);

		// A tab left open across the weekend comes back stale by however long it
		// was hidden, which the interval alone would not fix until its next tick.
		const onVisible = () => {
			if (!document.hidden) void ask().then(apply);
		};
		document.addEventListener('visibilitychange', onVisible);

		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', onVisible);
		};
	});

	const short = $derived(report ? report.tournaments - report.withStandings : 0);
	const shown = $derived(report?.missing.slice(0, SHOWN) ?? []);
	const winners = $derived(pulse?.winners.slice(0, WINNERS) ?? []);

	/**
	 * The week before, read to the same day of its own week.
	 *
	 * Signed, because the number only means something as a direction: "26" says
	 * nothing on a Saturday afternoon, "26, three more than last week at this
	 * point" says whether the weekend is big or the importer is behind.
	 */
	const eventDelta = $derived(pulse ? pulse.tournaments - pulse.previousTournaments : null);

	const signed = (value: number) => `${value >= 0 ? '+' : ''}${value}`;

	const deltaClass = (value: number) =>
		value > 0 ? 'text-success' : value < 0 ? 'text-destructive' : 'text-muted-foreground';
</script>

<div class="flex flex-col gap-4">
	<div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
		{#if live}
			<!-- A dot rather than the word "live": it is the one thing on the page
				 that is still moving, and it says so without taking a line. -->
			<span class="relative flex size-2 shrink-0" aria-hidden="true">
				<span class="absolute inline-flex size-full animate-ping rounded-full bg-success/60"></span>
				<span class="relative inline-flex size-2 rounded-full bg-success"></span>
			</span>
		{/if}
		<span class="text-sm text-muted-foreground">
			{m.weekend_of({ weekend: formatDate(weekend) })}
		</span>
	</div>

	{#if !report || report.tournaments === 0}
		<p class="text-sm text-muted-foreground">{m.weekend_nothing_yet()}</p>
	{:else}
		<!-- Capped: the tile spans the grid, and three numbers spread over 1200px
			 stop reading as one figure. -->
		<div class="grid max-w-lg grid-cols-3 gap-3">
			<div class="flex min-w-0 flex-col">
				<span class="text-lg font-semibold tabular-nums">
					{report.tournaments}
					{#if eventDelta !== null && eventDelta !== 0}
						<span class="text-xs font-normal {deltaClass(eventDelta)}">{signed(eventDelta)}</span>
					{/if}
				</span>
				<span class="truncate text-xs text-muted-foreground">{m.weekend_events()}</span>
			</div>
			<div class="flex min-w-0 flex-col">
				<span class="text-lg font-semibold tabular-nums">{report.withStandings}</span>
				<span class="truncate text-xs text-muted-foreground">{m.weekend_with_standings()}</span>
			</div>
			<div class="flex min-w-0 flex-col">
				<span class="text-lg font-semibold tabular-nums">{report.entriesWithDeck}</span>
				<span class="truncate text-xs text-muted-foreground">{m.weekend_with_deck()}</span>
			</div>
		</div>

		{#if pulse}
			<!-- The week before cut at the same day of its own week: against a
				 finished weekend, a Saturday afternoon always reads as a collapse. -->
			<p class="text-xs text-muted-foreground">
				{m.weekend_versus_last({
					tournaments: pulse.previousTournaments,
					entries: pulse.previousEntries
				})}
			</p>
		{/if}

		<!-- Two columns where there is room: the winners are a list of events and
			 the standings are a list of decks, and stacked they push the freshness
			 line off the bottom of a tile meant to be read at a glance. -->
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
			{#if winners.length > 0}
				<div class="flex min-w-0 flex-col gap-2">
					<h3 class="flex items-center gap-1.5 text-sm font-medium">
						<Trophy class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
						{m.weekend_winners()}
					</h3>
					<ul class="flex flex-col gap-1.5">
						{#each winners as winner (winner.tournamentId)}
							<li>
								<a
									href={resolve('/(site)/(public)/tournaments/[id]', {
										id: String(winner.tournamentId)
									})}
									class="flex min-w-0 items-center gap-2 text-sm hover:underline"
								>
									<CardImage
										name={winner.leader}
										type="Leader"
										class="h-8 w-12 shrink-0 rounded bg-muted"
										preview={false}
									/>
									<span class="flex min-w-0 flex-col leading-tight">
										<span class="truncate">{winner.playerName}</span>
										<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
											<CountryFlag country={winner.country} />
											<span class="truncate">{winner.leader}</span>
										</span>
									</span>
									<span class="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">
										{m.dashboard_players({ players: winner.players })}
									</span>
								</a>
							</li>
						{/each}
					</ul>
				</div>
			{/if}

			{#if pulse && pulse.top.length > 0}
				<div class="flex min-w-0 flex-col gap-2">
					<h3 class="text-sm font-medium">{m.weekend_top()}</h3>
					<ul class="flex flex-col gap-1.5">
						{#each pulse.top as deck (deck.leader + deck.base)}
							<li>
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- archetypePath resolves the route and appends the pair -->
								<a
									href={archetypePath(deck.leader, deck.base)}
									class="flex min-w-0 items-center gap-2 text-sm hover:underline"
								>
									<CardImage
										name={deck.leader}
										type="Leader"
										class="h-8 w-12 shrink-0 rounded bg-muted"
										preview={false}
									/>
									<span class="flex min-w-0 items-center gap-1.5">
										<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
										<span class="truncate">{deck.leader}</span>
									</span>
									<span class="ml-auto shrink-0 tabular-nums">
										{deck.metaPercentage.toFixed(1)}%
									</span>
								</a>
							</li>
						{/each}
					</ul>
					<!-- Labelled provisional: a weekend half imported is not a metagame,
						 and a share printed without that caveat is the exact number
						 somebody will quote back. -->
					<p class="text-xs text-muted-foreground">{m.weekend_top_hint()}</p>
				</div>
			{/if}
		</div>

		{#if short > 0}
			<div class="flex flex-col gap-1">
				<span class="inline-flex items-center gap-1.5 text-xs font-medium text-warning">
					<CircleAlert class="size-3.5 shrink-0" aria-hidden="true" />
					{m.weekend_short({ count: short })}
				</span>
				<ul class="flex flex-col gap-0.5">
					{#each shown as event (event.id)}
						<li class="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
							<span class="tabular-nums">{formatDate(event.date)}</span>
							<span class="text-foreground">{event.location}</span>
							{#if event.organizer}<span>{event.organizer}</span>{/if}
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	{/if}

	<!-- The freshness line is the point of the tile, not a footnote: without it
		 an empty weekend and an importer that has not run look identical. -->
	{#if report?.lastImportAt}
		<p class="text-xs text-muted-foreground">
			{m.weekend_updated({ at: formatDateTime(report.lastImportAt, getLocale()) })}
		</p>
	{/if}
</div>
