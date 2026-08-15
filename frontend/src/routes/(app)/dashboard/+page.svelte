<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { jobLabel } from '$lib/job-name';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import { encodeListQuery } from '$shared/list_query';
	import { formatDate, formatDateTime } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];
	type Trend = Registry['meta.meta.deck_trend']['types']['response']['data'];
	type Tournament = Registry['tournaments.tournaments.index']['types']['response']['data'][number];
	type Article = Registry['articles.articles.index']['types']['response']['data'][number];
	type JobRun = Registry['jobRuns.job_runs.index']['types']['response']['data'][number];

	/**
	 * The landing page: what changed since the reader last looked.
	 *
	 * Every tile is a question one of the full pages answers at length, cut down
	 * to the few rows worth seeing without asking - and every tile links to that
	 * page rather than trying to replace it. Nothing here has an endpoint of its
	 * own: a dashboard that needed one would be a second definition of numbers
	 * the rest of the app already agrees on.
	 */
	const TOP_DECKS = 5;
	const RECENT_TOURNAMENTS = 5;
	const LATEST_ARTICLES = 3;
	const MOVERS = 3;

	/**
	 * A deck has to be this big a slice of the field before a swing in it counts
	 * as news. Without a floor the movers are three decks that went from one
	 * entry to two, which is the largest possible move in percentage terms and
	 * the smallest in every other sense.
	 */
	const MOVER_FLOOR = 1;

	/** Weeks averaged on each side of the comparison; see `movers`. */
	const WINDOW = 2;

	/**
	 * The buckets that are finished, which is every one but the week the reader
	 * is standing in. A week that is two days old holds two days of tournaments
	 * and would drag every archetype's average down at once.
	 */
	function complete(buckets: string[]): string[] {
		/* eslint-disable svelte/prefer-svelte-reactivity -- throwaways used to work out which Monday it is; nothing reads them back, so there is no reactivity to lose */
		const today = new Date();
		// Monday, the day date_trunc('week', …) puts a bucket's label on.
		const monday = new Date(
			today.getFullYear(),
			today.getMonth(),
			today.getDate() - ((today.getDay() + 6) % 7)
		);
		/* eslint-enable svelte/prefer-svelte-reactivity */

		// Built by hand rather than via toISOString, which converts to UTC first:
		// east of Greenwich that lands on the Sunday and drops a finished week.
		const pad = (value: number) => String(value).padStart(2, '0');
		const current = `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
		return buckets.filter((bucket) => bucket < current);
	}

	/** The average of the periods the deck was actually in; null if it was in none. */
	function mean(values: (number | null)[]): number | null {
		const present = values.filter((value): value is number => value !== null);
		if (present.length === 0) return null;
		return present.reduce((sum, value) => sum + value, 0) / present.length;
	}

	/** Held out of the markup so the anchor fits one line, which is the only
	 *  place a per-line eslint exemption can be attached to its href. */
	const NEWS_CLASS = 'flex items-start justify-between gap-2 hover:underline';

	/** min-h-9: the link out of a tile is the tile's only control, and a 20px
	 *  line of text is under half of what a thumb can hit. */
	const TILE_LINK_CLASS =
		'inline-flex min-h-9 items-center gap-1 py-1.5 text-sm text-primary hover:underline';

	let decks = $state<DeckScore[]>([]);
	let trend = $state<Trend | null>(null);
	let tournaments = $state<Tournament[]>([]);
	let articles = $state<Article[]>([]);
	let runs = $state<JobRun[]>([]);
	let unresolvedCount = $state<number | null>(null);
	let loading = $state(true);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters());

	const canSeeJobs = $derived(permissionsState.has(PERMISSION_SLUGS.JOBS_VIEW));
	const canAuditCards = $derived(permissionsState.has(PERMISSION_SLUGS.CARDS_AUDIT));

	const topDecks = $derived(decks.slice(0, TOP_DECKS));

	function deckHref(deck: { leader: string; base: string }): string {
		const params = new URLSearchParams({ leader: deck.leader, base: deck.base });
		return `${resolve('/meta/deck')}?${params}`;
	}

	/**
	 * Two weeks against the two before them, not this week against last.
	 *
	 * Week-on-week, the list was mostly noise: a deck whose players happened to
	 * skip one weekend read as a collapse, and any archetype that caught a big
	 * event read as a surge. Averaging a fortnight either side needs a move to
	 * survive two weekends before it counts as a move.
	 *
	 * The week in progress is dropped entirely. It holds whatever has been
	 * imported so far - often a single Tuesday store event - so measured against
	 * a finished week every deck in the field looks like it is falling, which is
	 * exactly the "deck that dropped only this week" problem.
	 *
	 * A deck absent from either half is skipped rather than counted as zero:
	 * turning up for the first time is not a rise, it is a deck with no history
	 * to compare against.
	 */
	const movers = $derived.by(() => {
		const buckets = complete(trend?.buckets ?? []);
		if (buckets.length < WINDOW * 2) return { rising: [], falling: [] };

		const end = buckets.length;
		const recent = [end - WINDOW, end] as const;
		const earlier = [end - WINDOW * 2, end - WINDOW] as const;

		const moves = (trend?.decks ?? [])
			.map((deck) => {
				const now = mean(deck.points.slice(...recent).map((point) => point.metaPercentage));
				const before = mean(deck.points.slice(...earlier).map((point) => point.metaPercentage));
				if (now === null || before === null) return null;
				if (Math.max(now, before) < MOVER_FLOOR) return null;
				return {
					leader: deck.leader,
					base: deck.base,
					aspect: deck.aspect,
					delta: now - before,
					now
				};
			})
			.filter((move) => move !== null);

		const sorted = [...moves].sort((a, b) => b.delta - a.delta);
		return {
			rising: sorted.filter((move) => move.delta > 0).slice(0, MOVERS),
			falling: sorted
				.filter((move) => move.delta < 0)
				.slice(-MOVERS)
				.reverse()
		};
	});

	const lastRun = $derived(runs[0] ?? null);

	async function load(param: string) {
		loading = true;

		const [scores, trendReport, events] = await Promise.all([
			api.request('meta.meta.deck_scores', { query: { q: param } }).safe(),
			api.request('meta.meta.deck_trend', { query: { q: param, bucket: 'week' } }).safe(),
			api
				.request('tournaments.tournaments.index', {
					query: { perPage: RECENT_TOURNAMENTS, q: param }
				})
				.safe()
		]);

		decks = scores[1] ? [] : scores[0].data;
		trend = trendReport[1] ? null : trendReport[0].data;
		tournaments = events[1] ? [] : events[0].data;
		loading = false;
	}

	/** News is not scoped by set or format, so it is fetched once rather than per filter change. */
	$effect(() => {
		const locale = getLocale();
		api
			.request('articles.articles.index', {
				query: {
					perPage: LATEST_ARTICLES,
					q: encodeListQuery({
						filters: [{ field: 'locale', operator: 'eq', value: locale }],
						sort: []
					})
				}
			})
			.safe()
			.then(([result, error]) => {
				articles = error ? [] : result.data;
			});
	});

	$effect(() => {
		if (!canSeeJobs) return;
		api
			.request('jobRuns.job_runs.index', { query: { perPage: 1 } })
			.safe()
			.then(([result, error]) => {
				runs = error ? [] : result.data;
			});
	});

	$effect(() => {
		if (!canAuditCards) return;
		api
			.request('cards.cards.unresolved', {})
			.safe()
			.then(([result, error]) => {
				unresolvedCount = error ? null : result.data.length;
			});
	});

	$effect(() => {
		cardArtState.load();
		if (!ready) return;
		load(query.param);
	});
</script>

{#snippet tile(title: string, href: string, linkLabel: string, body: import('svelte').Snippet)}
	<Card>
		<div class="flex flex-col gap-3">
			<div class="flex items-baseline justify-between gap-3">
				<h2 class="font-semibold">{title}</h2>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the caller resolves the path; some carry a query string the rule cannot see through -->
				<a {href} class={TILE_LINK_CLASS}>
					{linkLabel}
					<ChevronRight class="size-4 shrink-0" aria-hidden="true" />
				</a>
			</div>
			{@render body()}
		</div>
	</Card>
{/snippet}

{#snippet moverRow(move: { leader: string; base: string; aspect: string; delta: number })}
	<div class="flex items-center justify-between gap-3">
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- deckHref() resolves the route and appends the archetype as a query string -->
		<a href={deckHref(move)} class="flex min-w-0 items-center gap-2 hover:underline">
			<CardImage name={move.leader} type="Leader" class="h-10 w-14 shrink-0 bg-muted" />
			<div class="flex min-w-0 flex-col leading-tight">
				<span class="truncate text-sm">{move.leader}</span>
				<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
					<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(move.aspect)}"></span>
					<span class="truncate">{move.base}</span>
				</span>
			</div>
		</a>
		<span
			class="flex shrink-0 items-center gap-1 text-sm tabular-nums {move.delta > 0
				? 'text-success'
				: 'text-destructive'}"
		>
			{#if move.delta > 0}
				<ArrowUp class="size-3.5" aria-hidden="true" />
			{:else}
				<ArrowDown class="size-3.5" aria-hidden="true" />
			{/if}
			{Math.abs(move.delta).toFixed(1)} pt
		</span>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.dashboard_title()} subtitle={m.dashboard_subtitle()} />

	<!-- The same bar the data pages carry, and the same stored scope: the numbers
		 below are the ones those pages would show, so they have to answer to the
		 same set and format. -->
	<FilterBar {filters} {query} />

	<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
		{#snippet topDecksBody()}
			{#if loading}
				<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
			{:else if topDecks.length === 0}
				<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
			{:else}
				<ol class="flex flex-col gap-2">
					{#each topDecks as deck, index (`${deck.leader}||${deck.base}`)}
						<li>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- deckHref() resolves the route and appends the archetype as a query string -->
							<a href={deckHref(deck)} class="flex items-center gap-2 hover:underline">
								<span class="w-4 shrink-0 text-sm text-muted-foreground tabular-nums">
									{index + 1}
								</span>
								<CardImage name={deck.leader} type="Leader" class="h-10 w-14 shrink-0 bg-muted" />
								<div class="flex min-w-0 flex-1 flex-col leading-tight">
									<span class="truncate text-sm font-medium">{deck.leader}</span>
									<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
										<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
										<span class="truncate">{deck.base}</span>
									</span>
								</div>
								<span class="shrink-0 text-sm font-semibold tabular-nums">
									{deck.totalScore.toFixed(1)}
								</span>
							</a>
						</li>
					{/each}
				</ol>
			{/if}
		{/snippet}
		{@render tile(m.dashboard_top_decks(), resolve('/meta'), m.dashboard_open(), topDecksBody)}

		{#snippet moversBody()}
			{#if loading}
				<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
			{:else if movers.rising.length === 0 && movers.falling.length === 0}
				<p class="text-sm text-muted-foreground">{m.dashboard_movers_empty()}</p>
			{:else}
				<div class="flex flex-col gap-4">
					{#if movers.rising.length > 0}
						<div class="flex flex-col gap-2">
							<span class="text-xs font-medium text-muted-foreground">
								{m.dashboard_rising()}
							</span>
							{#each movers.rising as move (`${move.leader}||${move.base}`)}
								{@render moverRow(move)}
							{/each}
						</div>
					{/if}
					{#if movers.falling.length > 0}
						<div class="flex flex-col gap-2">
							<span class="text-xs font-medium text-muted-foreground">
								{m.dashboard_falling()}
							</span>
							{#each movers.falling as move (`${move.leader}||${move.base}`)}
								{@render moverRow(move)}
							{/each}
						</div>
					{/if}
					<p class="text-xs text-muted-foreground">{m.dashboard_movers_hint()}</p>
				</div>
			{/if}
		{/snippet}
		{@render tile(m.dashboard_movers(), resolve('/meta/trend'), m.dashboard_open(), moversBody)}

		{#snippet tournamentsBody()}
			{#if loading}
				<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
			{:else if tournaments.length === 0}
				<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
			{:else}
				<ul class="flex flex-col gap-2">
					{#each tournaments as tournament (tournament.id)}
						<li>
							<a
								href={resolve('/(app)/tournaments/[id]', { id: String(tournament.id) })}
								class="flex items-center justify-between gap-3 hover:underline"
							>
								<div class="flex min-w-0 flex-col leading-tight">
									<span class="truncate text-sm">{tournament.type}</span>
									<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
										<CountryFlag country={tournament.country} />
										<span class="tabular-nums">{formatDate(tournament.date)}</span>
									</span>
								</div>
								<span class="shrink-0 text-sm text-muted-foreground tabular-nums">
									{m.dashboard_players({ players: tournament.players })}
								</span>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		{/snippet}
		{@render tile(
			m.dashboard_recent_tournaments(),
			resolve('/tournaments'),
			m.dashboard_open(),
			tournamentsBody
		)}

		{#snippet newsBody()}
			{#if articles.length === 0}
				<p class="text-sm text-muted-foreground">{m.news_empty()}</p>
			{:else}
				<ul class="flex flex-col gap-2">
					{#each articles as article (article.id)}
						<li>
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the publisher's own address, stored with the article; there is no app route to resolve -->
							<a href={article.url} target="_blank" rel="noreferrer noopener" class={NEWS_CLASS}>
								<div class="flex min-w-0 flex-col leading-tight">
									<span class="truncate text-sm">{article.title}</span>
									<span class="text-xs text-muted-foreground tabular-nums">
										{formatDate(article.publishedAt)}
									</span>
								</div>
								<ExternalLink
									class="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
									aria-hidden="true"
								/>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		{/snippet}
		{@render tile(m.dashboard_news(), resolve('/news'), m.dashboard_open(), newsBody)}

		<!-- The two housekeeping tiles, for the accounts that can act on them.
			 Whoever cannot fix a failed import does not need to be told about one. -->
		{#if canSeeJobs}
			{#snippet importBody()}
				{#if !lastRun}
					<p class="text-sm text-muted-foreground">{m.dashboard_no_runs()}</p>
				{:else}
					<div class="flex flex-col gap-1">
						<span class="text-sm">{jobLabel(lastRun.jobName)}</span>
						<span
							class="text-sm {lastRun.status === 'failed'
								? 'text-destructive'
								: lastRun.status === 'completed'
									? 'text-success'
									: 'text-muted-foreground'}"
						>
							{lastRun.status}
						</span>
						<span class="text-xs text-muted-foreground tabular-nums">
							{formatDateTime(lastRun.finishedAt ?? lastRun.startedAt, getLocale())}
						</span>
					</div>
				{/if}
			{/snippet}
			{@render tile(m.dashboard_last_import(), resolve('/jobs'), m.dashboard_open(), importBody)}
		{/if}

		{#if canAuditCards}
			{#snippet unresolvedBody()}
				{#if unresolvedCount === null}
					<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
				{:else}
					<p class="text-sm {unresolvedCount === 0 ? 'text-muted-foreground' : 'text-warning'}">
						{m.dashboard_unresolved_count({ count: unresolvedCount })}
					</p>
				{/if}
			{/snippet}
			{@render tile(
				m.dashboard_unresolved(),
				resolve('/unresolved-cards'),
				m.dashboard_open(),
				unresolvedBody
			)}
		{/if}
	</div>
</div>
