<script lang="ts">
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { getLocale } from '$lib/paraglide/runtime';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import WeekendLive from '$lib/components/meta/WeekendLive.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import MethodLinks from '$lib/components/common/MethodLinks.svelte';
	import { untrack } from 'svelte';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { createServerSeed } from '$lib/ssr';
	import type { PageProps } from './$types';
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
	type Unresolved = Registry['cards.cards.unresolved']['types']['response']['data'][number];
	type Highlights = Registry['meta.meta.card_highlights']['types']['response']['data'];
	type CardHighlight = Highlights['mostPlayed'][number];
	type PriceMove = Highlights['risers'][number];

	/**
	 * The landing page: what changed since the reader last looked.
	 *
	 * Every tile is a question one of the full pages answers at length, cut down
	 * to the few rows worth seeing without asking - and every tile links to that
	 * page rather than trying to replace it. Nothing here has an endpoint of its
	 * own: a dashboard that needed one would be a second definition of numbers
	 * the rest of the app already agrees on.
	 */
	/**
	 * How many rows each tile holds.
	 *
	 * Set against each other rather than picked one at a time: the tiles sit two
	 * to a row, so a five-row tile beside a nine-row one leaves the short one
	 * padded with empty card. The movers tile draws two headed lists, so its
	 * count is per direction - and nine decks is what stands as tall as its two
	 * lists of four plus their headings.
	 *
	 * Tournaments and articles are the same count for the same reason: both draw
	 * a two-line row, so any difference between them is empty card on one side.
	 */
	const TOP_DECKS = 9;
	let { data }: PageProps = $props();

	const RECENT_TOURNAMENTS = 7;
	const LATEST_ARTICLES = 7;
	const MOVERS = 4;
	const CARD_HIGHLIGHTS = 4;

	/** Names listed on the unresolved tile before it just gives the count. */
	const UNRESOLVED_SAMPLE = 4;

	/**
	 * A deck has to be this big a slice of the field before a swing in it counts
	 * as news. Without a floor the movers are three decks that went from one
	 * entry to two, which is the largest possible move in percentage terms and
	 * the smallest in every other sense.
	 */
	const MOVER_FLOOR = 1;

	/** Weeks averaged on each side of the comparison; see `movers`. */
	const WINDOW = 2;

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

	/* Seeded from the server; see the meta page for why the read is untracked. */
	const server = untrack(() => data);

	let decks = $state<DeckScore[]>(server.decks ?? []);
	let trend = $state<Trend | null>(server.trend);
	let highlights = $state<Highlights | null>(server.highlights);
	let tournaments = $state<Tournament[]>(server.tournaments ?? []);
	let articles = $state<Article[] | null>(server.articles);

	const seed = createServerSeed(server.decks === null ? null : server.q);
	/** The language the server fetched the news in; see the news page. */
	let servedLocale: string | null = server.articles === null ? null : server.locale;
	let runs = $state<JobRun[]>([]);
	let unresolved = $state<Unresolved[] | null>(null);
	let loading = $state(server.decks === null);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters(query));

	const canSeeJobs = $derived(permissionsState.has(PERMISSION_SLUGS.JOBS_VIEW));
	const canAuditCards = $derived(permissionsState.has(PERMISSION_SLUGS.CARDS_AUDIT));

	const topDecks = $derived(decks.slice(0, TOP_DECKS));

	function deckHref(deck: { leader: string; base: string }): string {
		return archetypePath(deck.leader, deck.base);
	}

	/** The card page opens on a card the same way the deck page opens on a pair. */
	function cardHref(card: { cardId: number }): string {
		return `${resolve('/meta/card')}?cardId=${card.cardId}`;
	}

	function moneyOf(move: PriceMove): string {
		return new Intl.NumberFormat(getLocale(), {
			style: 'currency',
			currency: move.currency
		}).format(move.price);
	}

	/**
	 * Two weeks against the two before them, not this week against last.
	 *
	 * Week-on-week, the list was mostly noise: a deck whose players happened to
	 * skip one weekend read as a collapse, and any archetype that caught a big
	 * event read as a surge. Averaging a fortnight either side needs a move to
	 * survive two weekends before it counts as a move.
	 *
	 * The week in progress never arrives - the report leaves it out, for the
	 * reason getDeckTrend gives - so every bucket here is a finished one.
	 *
	 * A deck absent from either half is skipped rather than counted as zero:
	 * turning up for the first time is not a rise, it is a deck with no history
	 * to compare against.
	 */
	const movers = $derived.by(() => {
		const buckets = trend?.buckets ?? [];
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

		const [scores, trendReport, events, cards] = await Promise.all([
			api.request('meta.meta.deck_scores', { query: { q: param } }).safe(),
			api.request('meta.meta.deck_trend', { query: { q: param, bucket: 'week' } }).safe(),
			api
				.request('tournaments.tournaments.index', {
					query: { perPage: RECENT_TOURNAMENTS, q: param }
				})
				.safe(),
			api
				.request('meta.meta.card_highlights', { query: { q: param, limit: CARD_HIGHLIGHTS } })
				.safe()
		]);

		decks = scores[1] ? [] : scores[0].data;
		trend = trendReport[1] ? null : trendReport[0].data;
		tournaments = events[1] ? [] : events[0].data;
		highlights = cards[1] ? null : cards[0].data;
		loading = false;
	}

	/** News is not scoped by set or format, so it is fetched once rather than per filter change. */
	$effect(() => {
		const locale = getLocale();
		if (locale === servedLocale) {
			servedLocale = null;
			return;
		}
		servedLocale = null;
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
				unresolved = error ? [] : result.data;
			});
	});

	$effect(() => {
		cardArtState.load();
		if (!ready) return;
		// Skipped while the server's answer still stands; see createServerSeed.
		if (seed.covers(query.param)) return;
		load(query.param);
	});
</script>

{#snippet tile(title: string, href: string, linkLabel: string, body: import('svelte').Snippet)}
	<!-- h-full only bites inside a grid whose cells stretch, which is the pair of
		 housekeeping tiles at the bottom; the ragged rows above are laid out
		 items-start, where a cell is as tall as its own content either way. -->
	<Card class="h-full">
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

{#snippet rowsSkeleton(count: number, art: string | null)}
	<div class="flex flex-col gap-2">
		{#each { length: count }, row (row)}
			<div class="flex items-center justify-between gap-3">
				<div class="flex min-w-0 flex-1 items-center gap-2">
					{#if art}
						<Skeleton class="{art} shrink-0" rounded="md" />
					{/if}
					<div class="flex min-w-0 flex-1 flex-col gap-1.5">
						<Skeleton class="h-3 w-2/3" />
						<Skeleton class="h-2.5 w-2/5" />
					</div>
				</div>
				<Skeleton class="h-3 w-10 shrink-0" />
			</div>
		{/each}
	</div>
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

{#snippet cardRow(card: CardHighlight, detail: string, figure: string, figureClass: string)}
	<div class="flex items-center justify-between gap-3">
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- cardHref() resolves the route and appends the card id as a query string -->
		<a href={cardHref(card)} class="flex min-w-0 items-center gap-2 hover:underline">
			<CardImage name={card.name} class="h-12 w-9 shrink-0 bg-muted" />
			<div class="flex min-w-0 flex-col leading-tight">
				<span class="truncate text-sm">{card.name}</span>
				<span class="truncate text-xs text-muted-foreground tabular-nums">{detail}</span>
			</div>
		</a>
		<span class="shrink-0 text-sm tabular-nums {figureClass}">{figure}</span>
	</div>
{/snippet}

{#snippet priceRow(move: PriceMove)}
	{@const up = move.changePercentage > 0}
	<div class="flex items-center justify-between gap-3">
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- see cardRow -->
		<a href={cardHref(move)} class="flex min-w-0 items-center gap-2 hover:underline">
			<CardImage name={move.name} class="h-12 w-9 shrink-0 bg-muted" />
			<div class="flex min-w-0 flex-col leading-tight">
				<span class="truncate text-sm">{move.name}</span>
				<span class="truncate text-xs text-muted-foreground tabular-nums">{moneyOf(move)}</span>
			</div>
		</a>
		<span
			class="flex shrink-0 items-center gap-1 text-sm tabular-nums {up
				? 'text-success'
				: 'text-destructive'}"
		>
			{#if up}
				<ArrowUp class="size-3.5" aria-hidden="true" />
			{:else}
				<ArrowDown class="size-3.5" aria-hidden="true" />
			{/if}
			{Math.abs(move.changePercentage).toFixed(1)}%
		</span>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.dashboard_title()} subtitle={m.dashboard_subtitle()} />

	<!-- The same bar the data pages carry, and the same stored scope: the numbers
		 below are the ones those pages would show, so they have to answer to the
		 same set and format. -->
	<FilterBar {filters} {query} />

	<MethodLinks
		topics={[
			{ topic: 'share', label: m.meta_share() },
			{ topic: 'win', label: m.meta_win_rate() },
			{ topic: 'score', label: m.meta_total_score() },
			{ topic: 'sample', label: m.method_topic_sample() }
		]}
	/>

	<!-- items-start: a grid row stretches its cells to the tallest one, so the
		 tile with eight rows in it sized the tile beside it with four, and the
		 short one ended in a screenful of empty card. Each tile is now as tall as
		 what is in it; the row is ragged along the bottom, which is what a set of
		 tiles of different lengths honestly looks like. -->
	<div class="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
		<!-- First, and across the row on a wide screen: on a Sunday evening this is
			 the only thing on the page whose answer is different from an hour ago. -->
		{#snippet weekendBody()}
			<WeekendLive
				q={data.weekend.q}
				scopeQ={data.weekend.scopeQ}
				week={data.weekend.week}
				weekend={data.weekend.weekend}
				initial={data.weekend.report}
				initialPulse={data.weekend.pulse}
				live={data.weekend.live}
			/>
		{/snippet}
		<div class="lg:col-span-2">
			{@render tile(m.weekend_title(), resolve('/weekly'), m.dashboard_open(), weekendBody)}
		</div>

		{#snippet topDecksBody()}
			{#if loading}
				{@render rowsSkeleton(TOP_DECKS, 'h-10 w-14')}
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
				{@render rowsSkeleton(MOVERS * 2, 'h-10 w-14')}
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

		<!-- The card page cannot be opened without already having a card in mind,
			 which is the wrong way round when a set is new. These two tiles are the
			 way in: what the field registers, and what the market has repriced. -->
		{#snippet cardsBody()}
			{#if loading}
				{@render rowsSkeleton(CARD_HIGHLIGHTS * 2, 'h-12 w-9')}
			{:else if !highlights || highlights.mostPlayed.length === 0}
				<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
			{:else}
				<div class="flex flex-col gap-4">
					<div class="flex flex-col gap-2">
						<span class="text-xs font-medium text-muted-foreground">
							{m.dashboard_cards_played()}
						</span>
						{#each highlights.mostPlayed as card (card.cardId)}
							{@render cardRow(
								card,
								m.dashboard_cards_decks({ decks: card.decks }),
								`${card.inclusion.toFixed(1)}%`,
								''
							)}
						{/each}
					</div>
					{#if highlights.bestPerforming.length > 0}
						<div class="flex flex-col gap-2">
							<span class="text-xs font-medium text-muted-foreground">
								{m.dashboard_cards_winning()}
							</span>
							{#each highlights.bestPerforming as card (card.cardId)}
								{@render cardRow(
									card,
									m.dashboard_cards_decks({ decks: card.decks }),
									m.dashboard_cards_delta({
										points: `${(card.delta ?? 0) > 0 ? '+' : ''}${(card.delta ?? 0).toFixed(1)}`
									}),
									(card.delta ?? 0) > 0 ? 'text-success' : 'text-destructive'
								)}
							{/each}
						</div>
					{/if}
					<p class="text-xs text-muted-foreground">{m.dashboard_cards_hint()}</p>
				</div>
			{/if}
		{/snippet}
		{@render tile(m.dashboard_cards(), resolve('/meta/card'), m.dashboard_open(), cardsBody)}

		{#snippet pricesBody()}
			{#if loading}
				{@render rowsSkeleton(CARD_HIGHLIGHTS * 2, 'h-12 w-9')}
			{:else if !highlights || (highlights.risers.length === 0 && highlights.fallers.length === 0)}
				<p class="text-sm text-muted-foreground">{m.dashboard_prices_empty()}</p>
			{:else}
				<div class="flex flex-col gap-4">
					{#if highlights.risers.length > 0}
						<div class="flex flex-col gap-2">
							<span class="text-xs font-medium text-muted-foreground">
								{m.dashboard_prices_up()}
							</span>
							{#each highlights.risers as move (move.cardId)}
								{@render priceRow(move)}
							{/each}
						</div>
					{/if}
					{#if highlights.fallers.length > 0}
						<div class="flex flex-col gap-2">
							<span class="text-xs font-medium text-muted-foreground">
								{m.dashboard_prices_down()}
							</span>
							{#each highlights.fallers as move (move.cardId)}
								{@render priceRow(move)}
							{/each}
						</div>
					{/if}
					<p class="text-xs text-muted-foreground">
						{m.dashboard_prices_hint({ days: highlights.priceWindowDays })}
					</p>
				</div>
			{/if}
		{/snippet}
		{@render tile(m.dashboard_prices(), resolve('/cards'), m.dashboard_open(), pricesBody)}

		{#snippet tournamentsBody()}
			{#if loading}
				{@render rowsSkeleton(RECENT_TOURNAMENTS, null)}
			{:else if tournaments.length === 0}
				<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
			{:else}
				<ul class="flex flex-col gap-2">
					{#each tournaments as tournament (tournament.id)}
						<li>
							<a
								href={resolve('/(site)/(public)/tournaments/[id]', { id: String(tournament.id) })}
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
			{#if articles === null}
				{@render rowsSkeleton(LATEST_ARTICLES, null)}
			{:else if articles.length === 0}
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
			 Whoever cannot fix a failed import does not need to be told about one.

			 Their own grid, and the only row on the page whose cells stretch: both
			 tiles hold a handful of lines rather than a list, so left ragged they
			 were two boxes of different heights holding four lines between them. -->
		{#if canSeeJobs || canAuditCards}
			<div class="grid grid-cols-1 items-stretch gap-4 lg:col-span-2 lg:grid-cols-2">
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
					{@render tile(
						m.dashboard_last_import(),
						resolve('/jobs'),
						m.dashboard_open(),
						importBody
					)}
				{/if}

				{#if canAuditCards}
					<!-- The names, not only how many of them there are: the count says
						 there is work, the names say whether it is one misspelt card or a
						 whole set the catalog has not been imported for. -->
					{#snippet unresolvedBody()}
						{#if unresolved === null}
							{@render rowsSkeleton(UNRESOLVED_SAMPLE, null)}
						{:else}
							<div class="flex flex-col gap-2">
								<p
									class="text-sm {unresolved.length === 0
										? 'text-muted-foreground'
										: 'text-warning'}"
								>
									{m.dashboard_unresolved_count({ count: unresolved.length })}
								</p>
								{#if unresolved.length > 0}
									<ul class="flex flex-col gap-1.5">
										{#each unresolved.slice(0, UNRESOLVED_SAMPLE) as name (`${name.slot}|${name.name}`)}
											<li class="flex items-baseline justify-between gap-3">
												<span class="truncate text-sm">{name.name}</span>
												<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
													{m.dashboard_unresolved_entries({ entries: name.entries })}
												</span>
											</li>
										{/each}
									</ul>
								{/if}
							</div>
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
		{/if}
	</div>
</div>
