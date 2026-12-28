<script lang="ts">
	import { untrack } from 'svelte';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { findingsOf } from '$lib/findings';
	import { MOVER_CANDIDATES, moversOf } from '$lib/movers';
	import type { TrendReport } from '$lib/trend';
	import { createServerSeed } from '$lib/ssr';
	import { formatCount, formatDate } from '$lib/utils';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import CardRows, { type CardFigure } from '$lib/components/home/CardRows.svelte';
	import Findings from '$lib/components/home/Findings.svelte';
	import ForYou from '$lib/components/home/ForYou.svelte';
	import Housekeeping from '$lib/components/home/Housekeeping.svelte';
	import MoverList from '$lib/components/home/MoverList.svelte';
	import SectionHead from '$lib/components/home/SectionHead.svelte';
	import TopDecks from '$lib/components/home/TopDecks.svelte';
	import WeekendResults from '$lib/components/home/WeekendResults.svelte';
	import YearLine from '$lib/components/home/YearLine.svelte';
	import MetaMap from '$lib/components/meta/MetaMap.svelte';
	import { encodeListQuery } from '$shared/list_query';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';
	import { percent, signed } from '$lib/figures';
	import { marketText, priceState } from '$lib/prices.svelte';
	import PriceSettings from '$lib/components/common/PriceSettings.svelte';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];
	type Matchup = Registry['meta.meta.deck_matchups']['types']['response']['data'][number];
	type Article = Registry['articles.articles.index']['types']['response']['data'][number];
	type Highlights = Registry['meta.meta.card_highlights']['types']['response']['data'];
	type CardHighlight = Highlights['mostPlayed'][number];
	type PriceMove = Highlights['priceMoves']['cardmarket']['risers'][number];

	/**
	 * The state of the meta, for somebody with a tournament coming: what the scope says
	 * in a few sentences, then the field as a map and as a list, then what moved.
	 *
	 * No endpoint of its own: every figure here is one a full page shows, and a dashboard
	 * with its own query would be a second definition of numbers the site agrees on.
	 */
	let { data }: PageProps = $props();

	const LATEST_ARTICLES = 5;
	const CARD_HIGHLIGHTS = 4;

	/** Below this many decks every rate is mostly the prior, and the page says so. */
	const THIN_FIELD = 150;

	/* Seeded from the server; see the meta page for why the read is untracked. */
	const server = untrack(() => data);
	let decks = $state.raw<DeckScore[]>(server.decks ?? []);
	let trend = $state.raw<TrendReport | null>(server.trend);
	let highlights = $state.raw<Highlights | null>(server.highlights);
	let articles = $state.raw<Article[] | null>(server.articles);
	let popularMatchups = $state.raw<Matchup[] | null>(null);
	let loading = $state(server.decks === null);

	const seed = createServerSeed(server.decks === null ? null : server.q);
	/** The language the server fetched the news in; see the news page. */
	let servedLocale: string | null = server.articles === null ? null : server.locale;

	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);
	const filters = $derived(deckFilters(query));

	const movers = $derived(moversOf(trend));
	const findings = $derived(findingsOf(decks, movers, popularMatchups));
	const fieldSize = $derived(decks.reduce((sum, deck) => sum + deck.entries, 0));

	async function load(param: string) {
		loading = true;
		const [scores, trendReport, cards] = await Promise.all([
			api.request('meta.meta.deck_scores', { query: { q: param } }).safe(),
			api
				.request('meta.meta.deck_trend', {
					query: { q: param, bucket: 'week', limit: MOVER_CANDIDATES }
				})
				.safe(),
			api
				.request('meta.meta.card_highlights', { query: { q: param, limit: CARD_HIGHLIGHTS } })
				.safe()
		]);
		// The filters moved again while this was in flight.
		if (param !== query.param) return;

		decks = scores[1] ? [] : scores[0].data;
		trend = trendReport[1] ? null : trendReport[0].data;
		highlights = cards[1] ? null : cards[0].data;
		loading = false;
	}

	$effect(() => {
		if (!ready) return;
		// Skipped while the server's answer still stands; see createServerSeed.
		if (seed.covers(query.param)) return;
		load(query.param);
	});

	/** Asked after the field is known, because which deck to ask about is its answer. */
	const mostPlayed = $derived(
		decks.reduce<DeckScore | null>(
			(best, deck) => (deck.recentPercentage > (best?.recentPercentage ?? 0) ? deck : best),
			null
		)
	);
	$effect(() => {
		if (!ready || !mostPlayed) return;
		const { leader, base } = mostPlayed;
		let current = true;
		api
			.request('meta.meta.deck_matchups', {
				query: { q: untrack(() => query.param), leader, base }
			})
			.safe()
			.then(([result, error]) => {
				if (current) popularMatchups = error ? null : result.data;
			});
		return () => {
			current = false;
		};
	});

	/** News belongs to a language, not to a set or a format, so no filter asks for it again. */
	$effect(() => {
		const locale = getLocale();
		const served = locale === servedLocale;
		servedLocale = null;
		if (served) return;
		const q = encodeListQuery({
			filters: [{ field: 'locale', operator: 'eq', value: locale }],
			sort: []
		});
		api
			.request('articles.articles.index', { query: { perPage: LATEST_ARTICLES, q } })
			.safe()
			.then(([result, error]) => {
				articles = error ? [] : result.data;
			});
	});

	const toneOf = (value: number) => (value > 0 ? 'text-success' : 'text-destructive');

	function playedCard(card: CardHighlight): CardFigure {
		return {
			id: card.cardId,
			name: card.name,
			detail: m.dashboard_cards_decks({ decks: formatCount(card.decks) }),
			figure: percent(card.inclusion, 0)
		};
	}

	function winningCard(card: CardHighlight): CardFigure {
		const delta = card.delta ?? 0;
		return { ...playedCard(card), figure: signed(delta), tone: toneOf(delta) };
	}

	const priceMoves = $derived(highlights?.priceMoves[priceState.source]);

	function pricedCard(move: PriceMove): CardFigure {
		return {
			id: move.cardId,
			name: move.name,
			detail: marketText(priceState.source, move.price) ?? '',
			figure: `${signed(move.changePercentage)}%`,
			// Neither good nor bad: dearer is news for a seller and for a buyer alike.
			tone: ''
		};
	}
</script>

<div class="flex flex-col gap-5">
	<PageTitle
		title={m.dashboard_title()}
		help={[
			{ label: m.meta_share(), note: m.meta_help_share(), topic: 'share' },
			{ label: m.home_versus_field(), note: m.meta_help_meta_win(), topic: 'win' },
			{ label: m.home_help_findings(), note: m.home_help_findings_note(), topic: 'sample' },
			{ label: m.deck_help_colours_label(), note: m.deck_help_colours() }
		]}
	/>

	<FilterBar {filters} {query} windows>
		{#snippet aside()}
			<CoverageNote q={query.param} />
		{/snippet}
	</FilterBar>

	<YearLine />

	<ForYou q={ready ? query.param : null} initial={data.following} initialQ={data.q} />

	{#if !loading && decks.length === 0}
		<p class="rounded-lg border border-border bg-card px-4 py-8 text-center text-muted-foreground">
			{m.home_empty()}
		</p>
	{:else}
		{#if !loading && fieldSize < THIN_FIELD}
			<p class="text-sm text-warning">{m.home_thin({ entries: fieldSize })}</p>
		{/if}
		<Findings {findings} {loading} />

		<div class="grid gap-x-6 gap-y-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
			<section class="flex min-w-0 flex-col gap-1.5">
				<SectionHead
					title={m.home_map_title()}
					href={`${resolve('/meta')}?view=plot`}
					link={m.home_map_open()}
				/>
				<div class="rounded-lg border border-border bg-card px-3 py-2 sm:px-4">
					<MetaMap rows={decks} {loading} height={446} />
				</div>
			</section>
			<section class="flex min-w-0 flex-col gap-1.5">
				<SectionHead
					title={m.home_field_title()}
					href={resolve('/meta')}
					link={m.home_field_open()}
				/>
				<TopDecks {decks} {loading} />
			</section>
		</div>
	{/if}

	<div class="grid gap-x-6 gap-y-5 lg:grid-cols-2">
		<section class="flex min-w-0 flex-col gap-1.5">
			<SectionHead
				title={m.dashboard_movers()}
				href={resolve('/meta/trend')}
				link={m.home_trend_open()}
			/>
			<MoverList {movers} {loading} />
		</section>
		<WeekendResults {query} initial={data.pulse} />
	</div>

	<div class="grid gap-x-6 gap-y-5 lg:grid-cols-2">
		<section class="flex min-w-0 flex-col gap-1.5">
			<SectionHead
				title={m.dashboard_cards()}
				href={resolve('/cards')}
				link={m.home_cards_open()}
			/>
			<CardRows
				{loading}
				groups={[
					{
						title: m.home_cards_played(),
						cards: (highlights?.mostPlayed ?? []).map(playedCard)
					},
					{
						title: m.home_cards_winning(),
						cards: (highlights?.bestPerforming ?? []).map(winningCard)
					}
				]}
			/>
		</section>
		<section class="flex min-w-0 flex-col gap-1.5">
			<SectionHead title={m.dashboard_prices()}>
				{#snippet aside()}<PriceSettings inline />{/snippet}
			</SectionHead>
			<CardRows
				{loading}
				empty={m.dashboard_prices_empty()}
				groups={[
					{
						title: m.home_prices_up({ days: priceMoves?.days ?? 0 }),
						cards: (priceMoves?.risers ?? []).map(pricedCard)
					},
					{
						title: m.home_prices_down({ days: priceMoves?.days ?? 0 }),
						cards: (priceMoves?.fallers ?? []).map(pricedCard)
					}
				]}
			/>
		</section>
	</div>

	{#if articles && articles.length > 0}
		<section class="flex min-w-0 flex-col gap-1.5">
			<SectionHead title={m.dashboard_news()} href={resolve('/news')} link={m.home_news_open()} />
			<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
				{#each articles.slice(0, LATEST_ARTICLES) as article (article.id)}
					<li>
						<!-- eslint-disable svelte/no-navigation-without-resolve -- the publisher's own address, stored with the article; there is no app route to resolve -->
						<a
							href={article.url}
							target="_blank"
							rel="noreferrer noopener"
							class="flex min-h-11 items-center gap-3 px-3 py-2 text-sm hover:bg-accent/40"
						>
							<span class="min-w-0 flex-1 truncate">{article.title}</span>
							<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
								{formatDate(article.publishedAt)}
							</span>
							<ExternalLink class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<Housekeeping />
</div>
