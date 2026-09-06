<script lang="ts">
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import TrendChart from '$lib/components/common/TrendChart.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Stat from '$lib/components/common/Stat.svelte';
	import MethodLinks from '$lib/components/common/MethodLinks.svelte';
	import Table, { type Column } from '$lib/components/common/Table.svelte';
	import { confidenceFloor } from '$lib/confidence';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { formatDate } from '$lib/utils';
	import { PRICE_SOURCE_LABELS } from '$shared/prices';
	import { MAX_COPIES } from '$shared/star_wars';
	import type { Registry } from '$api-registry/schema';

	type Report = Registry['meta.meta.card_meta']['types']['response']['data'];
	type Usage = Report['archetypes'][number];
	type CardOption = { id: number; name: string; subtitle: string | null; set: string };

	/**
	 * Leaders and bases live in their own columns on an entry, never in
	 * deck_cards, so offering them here would be offering a search that cannot
	 * return anything.
	 */
	const DECK_CARD_TYPES = ['Unit', 'Event', 'Upgrade'];

	let report = $state<Report | null>(null);
	let loading = $state(false);
	let loadError = $state(false);
	let picked = $state<CardOption[]>([]);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters(query));

	/**
	 * The selection is local state, and the URL only seeds it and then mirrors
	 * it, rather than being the source of truth.
	 *
	 * Deriving it from `page.url.searchParams` instead looked tidier and did not
	 * work: `replaceState` changes the address bar without producing a
	 * navigation, so nothing re-read the search params and picking a card left
	 * the page on its empty state.
	 */
	let cardId = $state<number | null>(Number(page.url.searchParams.get('cardId')) || null);

	// The set is a disambiguator in the picker, but a card restored from the URL
	// has only the name the report gave back - so it is appended only when known.
	const cardLabel = (card: CardOption) =>
		`${card.name}${card.subtitle ? ` | ${card.subtitle}` : ''}${card.set ? ` (${card.set})` : ''}`;

	async function searchCards(search: string): Promise<CardOption[]> {
		const [result, error] = await api
			.request('cards.cards.search', {
				query: { q: search.trim(), types: DECK_CARD_TYPES.join(',') }
			})
			.safe();
		return error ? [] : result.data;
	}

	function pick(selected: CardOption[]) {
		picked = selected;
		cardId = selected[0]?.id ?? null;
		if (cardId === null) report = null;

		const next = new URL(page.url);
		if (cardId === null) next.searchParams.delete('cardId');
		else next.searchParams.set('cardId', String(cardId));
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- this is the current URL with one search param changed, not a route to resolve
		replaceState(next, page.state);
	}

	async function load(id: number, q: string) {
		loading = true;
		loadError = false;
		const [result, error] = await api
			.request('meta.meta.card_meta', { query: { cardId: id, q } })
			.safe();
		loading = false;
		if (error) {
			loadError = true;
			return;
		}
		report = result.data;
		// A card reached by link rather than by the picker still has to show its
		// name in the field.
		if (picked.length === 0) {
			picked = [{ id: result.data.cardId, name: result.data.name, subtitle: null, set: '' }];
		}
	}

	$effect(() => {
		cardArtState.load();
		if (!ready || cardId === null) return;
		load(cardId, query.param);
	});

	/**
	 * Under the floor a split is shown but never coloured. A card played by two
	 * decks that happened to win says nothing about the card, and a green number
	 * invites exactly that reading.
	 *
	 * Both sides have to clear it, not just the side running the card: an edge
	 * of +40 over the one deck in the archetype that left it out is a fact about
	 * that deck, not about the card.
	 */
	const EDGE = 2;

	/** Read off the archetypes on screen rather than fixed; see confidenceFloor. */
	const minDecks = $derived(
		confidenceFloor(
			(report?.archetypes ?? []).map((usage) => usage.archetypeDecks),
			2
		)
	);

	function deltaClass(usage: Usage): string {
		const without = usage.archetypeDecks - usage.decks;
		if (usage.delta === null || Math.min(usage.decks, without) < minDecks) {
			return 'text-muted-foreground';
		}
		if (usage.delta >= EDGE) return 'text-success';
		if (usage.delta <= -EDGE) return 'text-destructive';
		return 'text-foreground';
	}

	const pct = (value: number) => `${value.toFixed(1)}%`;
	const optionalPct = (value: number | null) => (value === null ? '—' : pct(value));
	const signed = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(1)}`;

	const summary = $derived(report?.summary ?? null);

	const price = $derived(report?.price ?? null);
	const priceLabel = $derived(
		price === null
			? null
			: new Intl.NumberFormat(undefined, { style: 'currency', currency: price.currency }).format(
					price.price
				)
	);

	const trendPoints = $derived(report?.trend.inclusion ?? []);
	const priceTrend = $derived(report?.priceTrend ?? { days: [], prices: [] });

	const money = $derived.by(() => {
		const currency = price?.currency ?? 'USD';
		const format = new Intl.NumberFormat(undefined, { style: 'currency', currency });
		return (value: number) => format.format(value);
	});

	/** Held out of the markup so the anchor fits one line, which is the only
	 *  place a per-line eslint exemption can be attached to its href. */
	const CARD_CLASS =
		'flex flex-col gap-3 rounded-lg border border-border bg-card p-3 active:bg-accent/50';

	function deckHref(usage: Usage): string {
		return archetypePath(usage.leader, usage.base);
	}
</script>

{#snippet figure(label: string, value: string, detail: string)}
	<div class="flex min-w-0 flex-col gap-0.5">
		<span class="text-xs text-muted-foreground">{label}</span>
		<span class="text-lg leading-tight font-semibold tabular-nums">{value}</span>
		<span class="text-xs text-muted-foreground">{detail}</span>
	</div>
{/snippet}

{#snippet deckName(usage: Usage, imageClass: string)}
	<span class="flex min-w-0 items-center gap-2">
		<CardImage name={usage.leader} type="Leader" class="{imageClass} shrink-0 bg-muted" />
		<span class="flex min-w-0 flex-col">
			<span class="truncate text-sm font-medium" title={usage.leader}>{usage.leader}</span>
			<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
				<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(usage.aspect)}"></span>
				<span class="truncate">{usage.base}</span>
			</span>
		</span>
	</span>
{/snippet}

{#snippet deckCell(usage: Usage)}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- deckHref() resolves the route and appends the archetype as a query string; the rule cannot see through the call -->
	<a href={deckHref(usage)} class="flex min-w-0 items-center gap-2 hover:underline">
		{@render deckName(usage, 'h-11 w-16')}
	</a>
{/snippet}

{#snippet inclusionCell(usage: Usage)}
	<div class="flex flex-col">
		<span class="tabular-nums">{pct(usage.inclusion)}</span>
		<span class="text-xs text-muted-foreground tabular-nums">
			{usage.decks}/{usage.archetypeDecks}
		</span>
	</div>
{/snippet}

{#snippet copiesCell(usage: Usage)}
	<span class="tabular-nums">{usage.averageCopies.toFixed(1)}</span>
{/snippet}

{#snippet withCell(usage: Usage)}
	<span class="tabular-nums">{pct(usage.winPercentage)}</span>
{/snippet}

{#snippet withoutCell(usage: Usage)}
	{#if usage.withoutWinPercentage === null}
		<span class="text-xs text-muted-foreground">{m.card_meta_no_baseline()}</span>
	{:else}
		<span class="tabular-nums">{pct(usage.withoutWinPercentage)}</span>
	{/if}
{/snippet}

{#snippet deltaCell(usage: Usage)}
	<span class="tabular-nums {deltaClass(usage)}">
		{usage.delta === null ? '—' : `${usage.delta > 0 ? '+' : ''}${usage.delta.toFixed(1)}`}
	</span>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle
		title={m.card_meta_title()}
		subtitle={m.card_meta_subtitle()}
		back={resolve('/meta')}
		backLabel={m.card_meta_back()}
	/>

	<!-- Type-to-search against the catalog rather than a select of every
		 printing: there are thousands, and the list grows with every set. -->
	<div class="w-full max-w-md">
		<Autocomplete
			label={m.card_meta_picker()}
			hint={m.card_meta_picker_hint()}
			placeholder={m.filters_search()}
			single
			selected={picked}
			fetcher={searchCards}
			getId={(card: CardOption) => card.id}
			getLabel={cardLabel}
			onchange={pick}
		/>
	</div>

	<FilterBar {filters} {query} />

	<MethodLinks
		topics={[
			{ topic: 'cards', label: m.method_topic_cards() },
			{ topic: 'win', label: m.meta_win_rate() },
			{ topic: 'sample', label: m.method_topic_sample() }
		]}
	/>

	{#if cardId === null}
		<p class="text-sm text-muted-foreground">{m.card_meta_prompt()}</p>
	{:else if loadError}
		<p class="text-sm text-destructive">{m.common_error_loading()}</p>
	{:else if loading && !report}
		<Card>
			<div class="flex flex-col gap-4 lg:flex-row lg:gap-6">
				<div class="flex items-center gap-3 lg:w-56 lg:shrink-0 lg:flex-col lg:items-start">
					<Skeleton class="h-28 w-20 shrink-0 lg:h-44 lg:w-32" rounded="md" />
					<div class="flex flex-1 flex-col gap-2">
						<Skeleton class="h-4 w-40" />
						<Skeleton class="h-5 w-20" />
						<Skeleton class="h-3 w-32" />
					</div>
				</div>
				<div
					class="flex flex-1 flex-col gap-6 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6"
				>
					{#each { length: 2 }, group (group)}
						<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
							{#each { length: 4 }, cell (cell)}
								<div class="flex flex-col gap-1.5">
									<Skeleton class="h-2.5 w-2/3" />
									<Skeleton class="h-5 w-1/2" />
									<Skeleton class="h-2.5 w-3/4" />
								</div>
							{/each}
						</div>
					{/each}
				</div>
			</div>
		</Card>
	{:else if report}
		<Card>
			<!-- The card down one side and its figures beside it, rather than the art
				 on a line of its own: a portrait card and a name occupy a fifth of a
				 laptop's width, and the four-fifths next to them were empty while the
				 numbers queued up underneath. -->
			<div class="flex flex-col gap-4 lg:flex-row lg:gap-6">
				<div class="flex min-w-0 items-center gap-3 lg:w-56 lg:shrink-0 lg:flex-col lg:items-start">
					<CardImage name={report.name} class="h-28 w-20 shrink-0 bg-muted lg:h-44 lg:w-32" />
					<div class="flex min-w-0 flex-col gap-0.5">
						<span class="truncate font-semibold" title={report.name}>{report.name}</span>
						{#if price && priceLabel}
							<span class="text-lg font-semibold tabular-nums">{priceLabel}</span>
							<!-- The marketplace and the date are part of the figure: a price
								 with neither is not a price, it is a number. -->
							<span class="text-xs text-muted-foreground">
								{m.card_meta_price_source({
									source: PRICE_SOURCE_LABELS[price.source],
									date: formatDate(price.fetchedAt)
								})}
								{#if price.currency === 'EUR'}
									· {m.price_converted()}
								{/if}
							</span>
						{:else}
							<span class="text-xs text-muted-foreground">{m.card_meta_price_none()}</span>
						{/if}
					</div>
				</div>

				{#if summary}
					<!-- Every figure carries its own denominator on the line under it.
						 Eight bare percentages with one-word labels read as a dashboard
						 and answered nothing: "31.2%" of what, "+4.9" of what unit, a
						 Top 8 rate with no field rate to sit next to. -->
					<div
						class="flex flex-1 flex-col gap-4 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6"
					>
						<div class="flex flex-col gap-2">
							<h3 class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
								{m.card_meta_group_played()}
							</h3>
							<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
								{@render figure(
									m.card_meta_stat_decks(),
									pct(report.inclusion),
									m.card_meta_stat_decks_detail({
										decks: report.decks,
										total: report.totalDecks
									})
								)}
								{@render figure(
									m.card_meta_stat_archetypes(),
									String(summary.archetypes),
									m.card_meta_stat_archetypes_detail({ total: summary.totalArchetypes })
								)}
								{@render figure(
									m.card_meta_stat_copies(),
									summary.averageCopies.toFixed(1),
									m.card_meta_stat_copies_detail({ max: MAX_COPIES })
								)}
								{@render figure(
									m.card_meta_stat_playset({ max: MAX_COPIES }),
									pct(summary.playsetPercentage),
									m.card_meta_stat_playset_detail()
								)}
							</div>
						</div>

						<div class="flex flex-col gap-2">
							<h3 class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
								{m.card_meta_group_results()}
							</h3>
							<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
								{@render figure(
									m.card_meta_stat_with(),
									pct(summary.winPercentage),
									m.card_meta_stat_with_detail()
								)}
								{@render figure(
									m.card_meta_stat_without(),
									optionalPct(summary.withoutWinPercentage),
									m.card_meta_stat_without_detail()
								)}
								<!-- Left uncoloured on purpose. The edge is positive for almost
									 every card, because within an archetype the decks that run a
									 popular card are the tuned lists - so zero is not the neutral
									 point and green would mark every card as good. -->
								{@render figure(
									m.card_meta_stat_delta(),
									summary.delta === null
										? '—'
										: m.card_meta_stat_delta_value({ points: signed(summary.delta) }),
									m.card_meta_stat_delta_detail()
								)}
								{@render figure(
									m.card_meta_stat_conversion(),
									optionalPct(summary.conversionPercentage),
									summary.conversionEntries > 0
										? m.card_meta_stat_conversion_detail({
												field: (summary.fieldConversionPercentage ?? 0).toFixed(1),
												made: summary.conversionMade,
												entries: summary.conversionEntries
											})
										: m.card_meta_summary_conversion_none()
								)}
							</div>
						</div>

						<p class="text-xs text-muted-foreground">{m.card_meta_summary_hint()}</p>
					</div>
				{/if}
			</div>
		</Card>

		{#if trendPoints.length > 1 || priceTrend.days.length > 1}
			<Card>
				{#snippet header()}
					<h2 class="text-lg font-semibold">{m.card_meta_trend_title()}</h2>
				{/snippet}
				<div class="flex flex-col gap-6 lg:flex-row lg:gap-8">
					{#if trendPoints.length > 1}
						<TrendChart
							values={trendPoints}
							labels={report.trend.buckets}
							format={pct}
							caption={m.card_meta_trend_axis()}
						/>
					{/if}
					{#if priceTrend.days.length > 1}
						<TrendChart
							values={priceTrend.prices}
							labels={priceTrend.days}
							format={money}
							caption={m.card_meta_price_axis()}
						/>
					{/if}
				</div>

				{#if priceTrend.days.length <= 1 && price}
					<!-- Under the row, not inside it: sitting beside the other chart it
						 read as that chart's own caption. One reading is not a line, and
						 saying so beats leaving a reader waiting for a plot that cannot
						 appear until tomorrow. -->
					<p class="border-t border-border pt-3 text-xs text-muted-foreground">
						{m.card_meta_price_history_empty()}
					</p>
				{/if}
			</Card>
		{/if}

		{#if report.archetypes.length === 0}
			<p class="text-sm text-muted-foreground">{m.card_meta_none()}</p>
		{:else}
			<!-- One number per line with the word for what it is. The table's own
				 headings are off the top of a phone by the time the reader is on the
				 third row, which left four bare percentages per deck and no way to
				 tell the one measured with the card from the one measured without. -->
			<div class="flex flex-col gap-2 sm:hidden">
				{#each report.archetypes as usage (`${usage.leader}\n${usage.base}`)}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- see deckCell -->
					<a href={deckHref(usage)} class={CARD_CLASS}>
						{@render deckName(usage, 'h-12 w-18')}
						<div class="grid grid-cols-4 gap-2 border-t border-border pt-2 text-sm">
							<Stat label={m.card_meta_column_inclusion()} value={pct(usage.inclusion)} />
							<Stat label={m.card_meta_column_copies()} value={usage.averageCopies.toFixed(1)} />
							<Stat label={m.card_meta_column_with()} value={pct(usage.winPercentage)} />
							<Stat
								label={m.card_meta_column_without()}
								value={usage.withoutWinPercentage === null ? '—' : pct(usage.withoutWinPercentage)}
							/>
						</div>
						<div class="flex items-baseline justify-between gap-2 text-sm">
							<span class="text-xs text-muted-foreground">
								{m.card_meta_decks_of({ decks: usage.decks, total: usage.archetypeDecks })}
							</span>
							<span class="tabular-nums {deltaClass(usage)}">
								{m.card_meta_column_delta()}
								{usage.delta === null
									? '—'
									: `${usage.delta > 0 ? '+' : ''}${usage.delta.toFixed(1)}`}
							</span>
						</div>
					</a>
				{/each}
			</div>

			<div class="hidden sm:block">
				<Table
					columns={[
						{ key: 'deck', header: m.card_meta_column_deck(), cell: deckCell },
						{ key: 'inclusion', header: m.card_meta_column_inclusion(), cell: inclusionCell },
						{ key: 'copies', header: m.card_meta_column_copies(), cell: copiesCell },
						{ key: 'with', header: m.card_meta_column_with(), cell: withCell },
						{ key: 'without', header: m.card_meta_column_without(), cell: withoutCell },
						{
							key: 'delta',
							header: m.card_meta_column_delta(),
							cell: deltaCell,
							class: 'text-right'
						} satisfies Column<Usage>
					]}
					rows={report.archetypes}
					rowKey={(usage) => `${usage.leader}\n${usage.base}`}
					{loading}
					error={loadError}
					fit
				/>
			</div>
		{/if}
	{/if}
</div>
