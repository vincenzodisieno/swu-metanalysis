<script lang="ts">
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Table, { type Column } from '$lib/components/common/Table.svelte';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import type { Registry } from '$api-registry/schema';

	type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

	let decks = $state<DeckScore[]>([]);
	let loading = $state(true);
	let loadError = $state(false);

	/** MetaManager caps meta share at 15% when scoring; the bar shows that
	 *  ceiling rather than hiding it. */
	const META_SHARE_CAP = 15;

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

	async function load() {
		loading = true;
		loadError = false;
		const [result, error] = await api.request('meta.meta.deck_scores', {}).safe();
		loading = false;
		if (error) {
			loadError = true;
			return;
		}
		decks = result.data;
	}

	$effect(() => {
		load();
		// Fetched once per session; the state guards against duplicate calls.
		cardArtState.load();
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

{#snippet winScoreCell(deck: DeckScore)}
	<span class="text-muted-foreground tabular-nums">{deck.winScore.toFixed(1)}</span>
{/snippet}

{#snippet metaScoreCell(deck: DeckScore)}
	<span class="text-muted-foreground tabular-nums">{deck.metaScore.toFixed(1)}</span>
{/snippet}

{#snippet totalCell(deck: DeckScore)}
	<span class="font-semibold tabular-nums">{deck.totalScore.toFixed(1)}</span>
{/snippet}

<div class="flex flex-col gap-6">
	<div>
		<h1 class="text-2xl font-bold tracking-tight">{m.meta_title()}</h1>
		<p class="text-sm text-muted-foreground">{m.meta_subtitle()}</p>
	</div>

	<Table
		columns={[
			{ key: 'rank', header: m.meta_rank(), cell: rankCell },
			{ key: 'deck', header: m.meta_deck(), cell: deckCell },
			{
				key: 'matches',
				header: m.meta_matches(),
				cell: matchesCell,
				class: 'hidden sm:table-cell'
			},
			{ key: 'win', header: m.meta_win_rate(), cell: winCell },
			{ key: 'meta', header: m.meta_share(), cell: metaCell },
			{
				key: 'winScore',
				header: m.meta_win_score(),
				cell: winScoreCell,
				class: 'hidden lg:table-cell'
			},
			{
				key: 'metaScore',
				header: m.meta_meta_score(),
				cell: metaScoreCell,
				class: 'hidden lg:table-cell'
			},
			{
				key: 'total',
				header: m.meta_total_score(),
				cell: totalCell,
				class: 'text-right'
			} satisfies Column<DeckScore>
		]}
		rows={decks}
		rowKey={(deck) => `${deck.leader}\n${deck.base}`}
		{loading}
		error={loadError}
	/>
</div>
