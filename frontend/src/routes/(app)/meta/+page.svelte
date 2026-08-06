<script lang="ts">
	import Download from '@lucide/svelte/icons/download';
	import Layers from '@lucide/svelte/icons/layers';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import { datedFilename, downloadCsv, toCsv } from '$lib/csv';
	import { resolve } from '$app/paths';
	import Button from '$lib/components/common/Button.svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Table, { type Column } from '$lib/components/common/Table.svelte';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import { deckFilters, createScopedListQuery } from '$lib/facets.svelte';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

	let decks = $state<DeckScore[]>([]);
	let loading = $state(true);
	let loadError = $state(false);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters());

	/**
	 * Sorted here rather than by the API: the whole table arrives in one
	 * response - it is one row per archetype, not a page of a long list - so
	 * re-ordering it is a comparison, not a round trip.
	 */
	const SORT_VALUE: Record<string, (deck: DeckScore) => number | string> = {
		deck: (deck) => `${deck.leader} ${deck.base}`,
		matches: (deck) => deck.totalMatches,
		win: (deck) => deck.winPercentage,
		meta: (deck) => deck.metaPercentage,
		total: (deck) => deck.totalScore
	};

	const rows = $derived.by(() => {
		const [entry] = query.sort;
		const pick = entry ? SORT_VALUE[entry.field] : undefined;
		if (!pick) return decks;
		const factor = entry.direction === 'asc' ? 1 : -1;
		return [...decks].sort((a, b) => {
			const left = pick(a);
			const right = pick(b);
			return (left < right ? -1 : left > right ? 1 : 0) * factor;
		});
	});

	/** MetaManager caps meta share at 15% when scoring; the bar shows that
	 *  ceiling rather than hiding it. */
	const META_SHARE_CAP = 15;

	/**
	 * The rows as sorted on screen, not as the API returned them: the export is
	 * meant to be the table the reader is looking at.
	 */
	function exportCsv() {
		downloadCsv(
			datedFilename('meta'),
			toCsv(
				[
					m.meta_rank(),
					'Leader',
					'Base',
					'Aspect',
					m.meta_matches(),
					m.meta_win_rate(),
					m.meta_win_raw_hint(),
					m.meta_share(),
					m.meta_win_score(),
					m.meta_meta_score(),
					m.meta_total_score()
				],
				rows.map((deck, index) => [
					index + 1,
					deck.leader,
					deck.base,
					deck.aspect,
					deck.totalMatches,
					deck.winPercentage,
					deck.rawWinPercentage,
					deck.metaPercentage,
					deck.winScore,
					deck.metaScore,
					deck.totalScore
				])
			)
		);
	}

	/** Archetype is identified by leader + base, so both travel in the query. */
	function deckHref(deck: DeckScore): string {
		const query = new URLSearchParams({ leader: deck.leader, base: deck.base });
		return `${resolve('/meta/deck')}?${query}`;
	}

	/**
	 * winPercentage is Bayesian-smoothed toward 50, so the real spread is
	 * narrow - roughly 44 to 56 on current data. A wide band would leave every
	 * row the same colour, so the threshold sits at 2 points either side.
	 */
	function winClass(pct: number): string {
		if (pct >= 52) return 'text-success';
		if (pct <= 48) return 'text-destructive';
		return 'text-foreground';
	}

	async function load(q: string) {
		loading = true;
		loadError = false;
		const [result, error] = await api.request('meta.meta.deck_scores', { query: { q } }).safe();
		loading = false;
		if (error) {
			loadError = true;
			return;
		}
		decks = result.data;
	}

	$effect(() => {
		// Fetched once per session; the state guards against duplicate calls.
		cardArtState.load();
		// Held until the default scope is in place, so the table is never drawn
		// once over every set and then again over one.
		if (!ready) return;
		load(query.param);
	});
</script>

{#snippet rankCell(deck: DeckScore)}
	{@const rank = decks.indexOf(deck) + 1}
	<span
		class={rank === 1
			? 'font-semibold text-primary'
			: rank <= 3
				? 'font-medium text-foreground'
				: 'text-muted-foreground'}
	>
		{rank}
	</span>
{/snippet}

{#snippet deckCell(deck: DeckScore)}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- deckHref() resolves the route and appends the archetype as a query string; the rule cannot see through the call -->
	<a href={deckHref(deck)} class="flex items-center gap-2.5 hover:underline">
		<CardImage name={deck.leader} type="Leader" class="h-18 w-27 shrink-0 bg-muted" />
		<div class="flex min-w-0 items-center gap-2">
			<span class="h-2.5 w-2.5 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
			<div class="flex min-w-0 flex-col">
				<span class="block max-w-40 truncate font-medium" title={deck.leader}>{deck.leader}</span>
				<span class="block max-w-40 truncate text-xs text-muted-foreground" title={deck.base}>
					{deck.base}
				</span>
			</div>
		</div>
	</a>
{/snippet}

{#snippet matchesCell(deck: DeckScore)}
	{deck.totalMatches}
{/snippet}

{#snippet winCell(deck: DeckScore)}
	<div class="flex flex-col">
		<span class="font-medium tabular-nums {winClass(deck.winPercentage)}">
			{deck.winPercentage.toFixed(1)}%
		</span>
		<span class="text-xs text-muted-foreground tabular-nums">
			{deck.rawWinPercentage.toFixed(1)}% {m.meta_win_raw_hint()}
		</span>
	</div>
{/snippet}

{#snippet metaCell(deck: DeckScore)}
	<div class="flex items-center gap-2">
		<span class="w-11 shrink-0 tabular-nums">{deck.metaPercentage.toFixed(1)}%</span>
		<div class="h-1.5 w-16 overflow-hidden rounded-full bg-muted" aria-hidden="true">
			<div
				class="h-full rounded-full bg-primary"
				style="width: {Math.min(deck.metaPercentage / META_SHARE_CAP, 1) * 100}%"
			></div>
		</div>
	</div>
{/snippet}

{#snippet totalCell(deck: DeckScore)}
	<div class="flex flex-col items-end">
		<span class="font-semibold tabular-nums">{deck.totalScore.toFixed(1)}</span>
		<span class="text-xs text-muted-foreground tabular-nums">
			{m.meta_win_score()}
			{deck.winScore.toFixed(1)} · {m.meta_meta_score()}
			{deck.metaScore.toFixed(1)}
		</span>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<PageTitle title={m.meta_title()} subtitle={m.meta_subtitle()} />
		<div class="flex flex-wrap gap-2">
			<Button variant="outline" size="sm" href={resolve('/meta/trend')}>
				{#snippet leadingIcon()}
					<TrendingUp class="size-4" aria-hidden="true" />
				{/snippet}
				{m.trend_link()}
			</Button>
			<Button variant="outline" size="sm" href={resolve('/meta/card')}>
				{#snippet leadingIcon()}
					<Layers class="size-4" aria-hidden="true" />
				{/snippet}
				{m.card_meta_link()}
			</Button>
			<Button variant="outline" size="sm" onclick={exportCsv} disabled={rows.length === 0}>
				{#snippet leadingIcon()}
					<Download class="size-4" aria-hidden="true" />
				{/snippet}
				{m.common_export_csv()}
			</Button>
		</div>
	</div>

	<FilterBar {filters} {query} />

	<Table
		columns={[
			{ key: 'rank', header: m.meta_rank(), cell: rankCell },
			{ key: 'deck', header: m.meta_deck(), cell: deckCell, sortField: 'deck' },
			{
				key: 'matches',
				header: m.meta_matches(),
				cell: matchesCell,
				class: 'hidden sm:table-cell',
				sortField: 'matches'
			},
			{ key: 'win', header: m.meta_win_rate(), cell: winCell, sortField: 'win' },
			{ key: 'meta', header: m.meta_share(), cell: metaCell, sortField: 'meta' },
			{
				key: 'total',
				header: m.meta_total_score(),
				cell: totalCell,
				class: 'text-right',
				sortField: 'total'
			} satisfies Column<DeckScore>
		]}
		{rows}
		rowKey={(deck) => `${deck.leader}\n${deck.base}`}
		{loading}
		error={loadError}
		sort={query.sort}
		onSort={(field) => query.toggleSort(field)}
	/>
</div>
