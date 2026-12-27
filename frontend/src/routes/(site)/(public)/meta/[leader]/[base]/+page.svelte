<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { slug } from '$lib/archetype';
	import type { CsvColumn } from '$lib/csv';
	import { createSettled } from '$lib/deferred.svelte';
	import { createScopedListQuery, tournamentFilters } from '$lib/facets.svelte';
	import { missionsState } from '$lib/missions.svelte';
	import { deckLabel, formatDate } from '$lib/utils';
	import CardStatsTable from '$lib/components/archetype/CardStatsTable.svelte';
	import DeckHeader from '$lib/components/archetype/DeckHeader.svelte';
	import MatchupHighlights from '$lib/components/archetype/MatchupHighlights.svelte';
	import BiasNotice from '$lib/components/common/BiasNotice.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import CsvButton from '$lib/components/common/CsvButton.svelte';
	import DeckPicker from '$lib/components/common/DeckPicker.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import Select from '$lib/components/common/Select.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Tabs from '$lib/components/common/Tabs.svelte';
	import CollectionCoverage from '$lib/components/decks/CollectionCoverage.svelte';
	import DeckSuggestion from '$lib/components/decks/DeckSuggestion.svelte';
	import AspectSpread from '$lib/components/meta/AspectSpread.svelte';
	import MatchupList from '$lib/components/meta/MatchupList.svelte';
	import { archetypePath } from '$lib/archetype';
	import { decodeListQuery, encodeListQuery, LIST_QUERY_PARAM } from '$shared/list_query';
	import { SIGNATURE_LIFT, SIGNATURE_MIN_INCLUSION } from '$shared/meta';
	import type { ArchetypeExtra } from './+page.server';
	import type { PageProps } from './$types';
	import { percent } from '$lib/figures';

	let { data }: PageProps = $props();

	const deck = $derived(data.deck);

	/** By name: every filter brings the same deck back as a new object. */
	const leader = $derived(deck.leader);
	const base = $derived(deck.base);
	$effect(() => missionsState.openedDeck({ leader, base }));

	const scoped = createScopedListQuery();
	const query = scoped.query;

	/**
	 * Without the cut: the population control over the card tables narrows only
	 * the lists cards are counted over, while a cut filter would narrow the whole
	 * page. Two controls with one name and two meanings is worse than either.
	 */
	const filters = $derived(tournamentFilters(query));

	/**
	 * Every figure is computed server-side, so a filter change navigates. It
	 * replaces history so Back leaves the page instead of undoing each filter.
	 */
	$effect(() => {
		const param = query.param;
		if (!scoped.ready || param === data.scopeQ) return;

		const next = new URL(page.url);
		next.searchParams.set(LIST_QUERY_PARAM, param);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the page's own address with one search param changed, not a route to resolve
		goto(next, { replaceState: true, noScroll: true, keepFocus: true });
	});

	/** One section at a time, in the address: "look at its matchups" is a link. */
	const TABS = ['overview', 'cards', 'list', 'matchups', 'lists'] as const;
	const tab = $derived(TABS.find((id) => id === page.url.searchParams.get('tab')) ?? 'overview');
	const tabs = $derived([
		{ id: 'overview', label: m.archetype_tab_overview() },
		{ id: 'cards', label: m.archetype_tab_cards() },
		{ id: 'list', label: m.archetype_tab_list() },
		{ id: 'matchups', label: m.archetype_tab_matchups() },
		{ id: 'lists', label: m.archetype_tab_lists() }
	]);

	/**
	 * Replaces history instead of pushing: otherwise "back to the standings" walks
	 * through every tab and population tried on the way.
	 */
	function setParam(key: string, value: string | null) {
		const next = new URL(page.url);
		if (value === null) next.searchParams.delete(key);
		else next.searchParams.set(key, value);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- this page's own address with one search param changed
		goto(next, { replaceState: true, noScroll: true, keepFocus: true });
	}
	const openTab = (id: string) => setParam('tab', id === 'overview' ? null : id);

	/** Which lists the cards are counted over. */
	const populations = $derived([
		{ value: 'all', label: m.archetype_among_all() },
		{ value: 'top8', label: m.archetype_among_top8() },
		{ value: 'winners', label: m.archetype_among_winners() }
	]);
	const populationCut = $derived(
		data.population === 'top8' ? 8 : data.population === 'winners' ? 1 : null
	);

	// The load may hand this over unresolved on a client-side navigation.
	const body = createSettled(() => data.extra, {
		cards: null,
		matchups: null,
		lists: null,
		pilots: null,
		listsCapped: false,
		movement: null,
		suggestion: null
	} as ArchetypeExtra);

	/**
	 * Entries with no readable list (unpublished, or melee's Not Valid, dropped on
	 * import) count in the meta share but in no card count. Only reported when the
	 * sample is uncapped: a capped one is short by design.
	 */
	const unreadable = $derived(
		body.current.lists && !body.current.listsCapped
			? Math.max(0, deck.entries - body.current.lists.length)
			: 0
	);

	const report = $derived(body.current.cards);
	const lists = $derived(report?.baseline.decks ?? 0);

	/**
	 * Aspects of the typical list: each card weighs the copies an average list
	 * runs, so archetypes with a thousand lists and with ten read on one scale.
	 * Main deck only: a sideboard is not in play.
	 */
	const spread = $derived.by(() => {
		const decks = report?.baseline.decks ?? 0;
		if (!report || decks === 0) return [];

		return report.cards.map((card) => ({
			aspects: card.aspects,
			copies:
				card.copies
					.filter((copy) => copy.zone === 'main')
					.reduce((sum, copy) => sum + copy.quantity * copy.decks, 0) / decks
		}));
	});

	/** The mirror is dropped: it is 50% by construction. */
	const matchups = $derived(
		(body.current.matchups ?? []).filter(
			(row) => row.leader !== deck.leader || row.base !== deck.base
		)
	);

	/**
	 * What makes this deck itself: the cards it runs far more than its colours do,
	 * then, where the set is too young to tell, simply the ones every list runs.
	 */
	const DEFINING = 8;
	const definingCards = $derived.by(() => {
		if (!report || lists === 0) return [];
		const main = report.cards.map((card) => ({
			name: card.name,
			lift: card.lift,
			inclusion: ((card.zones.find((split) => split.zone === 'main')?.decks ?? 0) / lists) * 100
		}));
		const signature = main
			.filter(
				(card) =>
					card.lift !== null &&
					card.lift >= SIGNATURE_LIFT &&
					card.inclusion >= SIGNATURE_MIN_INCLUSION
			)
			.sort((a, b) => b.inclusion - a.inclusion);
		const staples = main
			.filter((card) => !signature.includes(card))
			.sort((a, b) => b.inclusion - a.inclusion);
		return [...signature, ...staples].slice(0, DEFINING);
	});

	type CardCsvRow = {
		name: string;
		split: NonNullable<ArchetypeExtra['cards']>['cards'][number]['zones'][number];
	};
	const cardCsvRows = $derived(
		(body.current.cards?.cards ?? []).flatMap((card) =>
			card.zones.map((split) => ({ name: card.name, split }))
		)
	);
	const CARD_CSV: CsvColumn<CardCsvRow>[] = [
		{ label: m.csv_card(), value: (row) => row.name },
		{ label: m.csv_zone(), value: (row) => row.split.zone },
		{
			label: m.csv_inclusion(),
			value: (row) =>
				body.current.cards?.baseline.decks
					? (row.split.decks / body.current.cards.baseline.decks) * 100
					: null
		},
		{
			label: m.csv_lift(),
			value: (row) =>
				row.split.zone === 'main'
					? (body.current.cards?.cards.find((card) => card.name === row.name)?.lift ?? null)
					: null
		},
		{ label: m.csv_decks(), value: (row) => row.split.decks },
		{ label: m.csv_matches(), value: (row) => row.split.matches },
		{ label: m.csv_games(), value: (row) => row.split.games },
		{ label: m.csv_win(), value: (row) => row.split.winPercentage },
		{ label: m.csv_without_win(), value: (row) => row.split.without?.winPercentage ?? null }
	];
	type Suggestion = NonNullable<ArchetypeExtra['suggestion']>;

	/** The suggested list as the collection reads one: leader and base are cards to own too. */
	function suggestedCards(suggestion: Suggestion) {
		const cards: { name: string; quantity: number }[] = [];
		const { leaderCard, baseCard } = suggestion;
		if (leaderCard) {
			const name = leaderCard.subtitle
				? `${leaderCard.name} | ${leaderCard.subtitle}`
				: leaderCard.name;
			cards.push({ name, quantity: 1 });
		}
		if (baseCard) cards.push({ name: baseCard.name, quantity: 1 });
		for (const slot of [...suggestion.main, ...suggestion.side]) {
			cards.push({ name: slot.name, quantity: slot.quantity });
		}
		return cards;
	}

	/**
	 * Carries the scope too. The leader filter shows no chip on /decklists (its
	 * picker filters by printing, an archetype spans several), so it applies
	 * silently: better than landing on an unfiltered list.
	 */
	const listsHref = $derived.by(() => {
		const q = encodeListQuery({
			filters: [
				...decodeListQuery(data.q).filters,
				{ field: 'leaderLabel', operator: 'eq', value: deck.leader },
				{ field: 'baseArchetype', operator: 'eq', value: deck.base }
			],
			sort: [{ field: 'rank', direction: 'asc' }]
		});
		return `${resolve('/decklists')}?${new URLSearchParams({ [LIST_QUERY_PARAM]: q })}`;
	});
</script>

<svelte:head>
	{#if !data.meta}
		<title>{deckLabel(deck.leader, deck.base)} · {m.app_name()}</title>
	{/if}
</svelte:head>

<!-- One choice for the card tables and the suggested list, which are read off the same lists. -->
{#snippet among()}
	<Select
		label={m.archetype_among()}
		options={populations}
		value={data.population}
		onchange={(id) => setParam('among', id === 'all' ? null : id)}
	/>
{/snippet}

{#snippet pilotRows(limit: number)}
	<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
		{#each (body.current.pilots?.pilots ?? []).slice(0, limit) as pilot (pilot.playerId)}
			<li>
				<a
					class="flex items-center justify-between gap-3 px-3 py-2 hover:bg-accent/40"
					href={resolve('/(site)/(public)/players/[id]', { id: String(pilot.playerId) })}
				>
					<span class="min-w-0">
						<span class="block truncate font-medium">{pilot.name}</span>
						<span class="block text-xs text-muted-foreground tabular-nums">
							{m.archetype_pilot_detail({
								titles: pilot.titles,
								top8: pilot.top8,
								entries: pilot.entries
							})}
						</span>
					</span>
					<span class="shrink-0 tabular-nums">
						{pilot.wins}-{pilot.losses}{pilot.draws > 0 ? `-${pilot.draws}` : ''}
					</span>
				</a>
			</li>
		{:else}
			<li class="px-3 py-4 text-sm text-muted-foreground">{m.common_no_results()}</li>
		{/each}
	</ul>
{/snippet}

{#snippet listRows(limit: number)}
	<ul class="divide-y divide-border/60 overflow-hidden rounded-lg border border-border bg-card">
		{#each (body.current.lists ?? []).slice(0, limit) as entry (entry.id)}
			<li>
				<a
					class="flex items-center gap-3 px-3 py-2 hover:bg-accent/40"
					href={resolve('/(site)/(public)/entries/[id]', { id: String(entry.id) })}
				>
					<span class="w-9 shrink-0 font-display text-lg font-semibold tabular-nums">
						{entry.rank ? `${entry.rank}°` : '—'}
					</span>
					<span class="min-w-0 flex-1">
						<span class="block truncate font-medium">{entry.playerName}</span>
						<span class="flex items-center gap-1.5 text-xs text-muted-foreground">
							<CountryFlag country={entry.tournament.country} />
							<span class="truncate">
								{entry.tournament.name}
							</span>
						</span>
					</span>
					<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
						{entry.tournament.date ? formatDate(entry.tournament.date) : ''}
					</span>
				</a>
			</li>
		{:else}
			<li class="px-3 py-4 text-sm text-muted-foreground">{m.common_no_results()}</li>
		{/each}
	</ul>
{/snippet}

{#snippet sectionHead(title: string, more?: string, target?: string)}
	<div class="flex items-baseline justify-between gap-3">
		<h2 class="font-display text-lg font-semibold">{title}</h2>
		{#if more && target}
			<button
				type="button"
				class="min-h-9 text-sm text-primary hover:underline"
				onclick={() => openTab(target)}
			>
				{more}
			</button>
		{/if}
	</div>
{/snippet}

<div class="flex flex-col gap-4">
	<DeckHeader
		{deck}
		rank={data.rank}
		fieldSize={data.fieldSize}
		shareChange={body.current.movement?.metaDelta ?? null}
		outOfScope={data.outOfScope}
	/>

	<FilterBar {filters} {query} windows>
		{#snippet aside()}
			<CoverageNote q={data.q} />
		{/snippet}
	</FilterBar>

	{#if data.outOfScope}
		<p class="py-6 text-muted-foreground">{m.archetype_out_of_scope()}</p>
	{:else}
		<Tabs {tabs} active={tab} onChange={openTab} />

		{#if body.pending}
			<Skeleton class="h-96 w-full" rounded="md" />
		{:else if tab === 'overview'}
			<MatchupHighlights {matchups} />

			{#if definingCards.length > 0}
				<section class="mt-2 flex flex-col gap-2">
					{@render sectionHead(m.archetype_core_title(), m.archetype_core_all(), 'cards')}
					<ul class="grid grid-cols-2 gap-2 md:grid-cols-4">
						{#each definingCards as card (card.name)}
							<li class="overflow-hidden rounded-lg border border-border bg-card">
								<CardImage
									name={card.name}
									shape="strip"
									class="h-14 w-full rounded-none sm:h-16"
									alt=""
								/>
								<div class="flex items-baseline justify-between gap-2 px-2.5 py-1.5">
									<CardName name={card.name} class="block text-sm font-medium" />
									<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
										{percent(card.inclusion, 0)}
									</span>
								</div>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			<div class="mt-2 grid gap-5 md:grid-cols-2">
				<section class="flex min-w-0 flex-col gap-2">
					{@render sectionHead(m.archetype_pilots_title(), m.archetype_lists_all(), 'lists')}
					{@render pilotRows(5)}
				</section>
				<section class="flex min-w-0 flex-col gap-2">
					{@render sectionHead(m.archetype_lists_title(), m.archetype_lists_all(), 'lists')}
					{@render listRows(5)}
				</section>
			</div>

			<div class="flex flex-wrap gap-2">
				<Button
					variant="outline"
					href={`${resolve('/meta/prepare')}?${new URLSearchParams({ leader: deck.leader, base: deck.base })}`}
				>
					{m.archetype_prepare()}
				</Button>
				<Button variant="outline" href={resolve('/lists/import')}>
					{m.archetype_check_list()}
				</Button>
			</div>
		{:else if tab === 'cards'}
			<div class="flex flex-wrap items-center gap-2">
				{@render among()}
				<DeckPicker
					label={m.cards_versus_label()}
					placeholder={m.cards_versus_label()}
					q={data.q}
					value={data.versus}
					clearable
					onchange={(opponent) =>
						setParam('vs', opponent ? `${slug(opponent.leader)}--${slug(opponent.base)}` : null)}
				/>
				<div class="ml-auto hidden sm:block">
					<CsvButton
						filename={`${deck.leader}-${deck.base}-cards`}
						columns={CARD_CSV}
						rows={cardCsvRows}
					/>
				</div>
			</div>
			<BiasNotice cut={populationCut} />

			{#if !report || lists === 0}
				<p class="py-6 text-muted-foreground">{m.archetype_no_cards()}</p>
			{:else}
				<CardStatsTable {report} versus={data.versus !== null} />
				<p class="max-w-[75ch] text-sm text-muted-foreground">{m.archetype_delta_hint()}</p>
				{#if spread.length > 0}
					<div class="max-w-2xl rounded-lg border border-border bg-card p-4">
						<AspectSpread items={spread} note={m.aspects_spread_typical()} />
					</div>
				{/if}
			{/if}
		{:else if tab === 'list'}
			{@const suggestion = body.current.suggestion}
			<!-- Outside the check: a choice that finds no list must be there to be undone. -->
			<div class="flex flex-wrap items-center gap-2">{@render among()}</div>
			<BiasNotice cut={populationCut} />

			{#if suggestion && suggestion.mainCount > 0}
				<DeckSuggestion {suggestion}>
					{#snippet extra()}
						<CollectionCoverage
							cards={suggestedCards(suggestion)}
							source={deckLabel(deck.leader, deck.base)}
						/>
					{/snippet}
				</DeckSuggestion>
			{:else}
				<p class="py-6 text-muted-foreground">{m.archetype_no_cards()}</p>
			{/if}
		{:else if tab === 'matchups'}
			<div class="max-w-4xl">
				<MatchupList {matchups} limit={40} href={(row) => archetypePath(row.leader, row.base)} />
			</div>
		{:else}
			<div class="grid gap-5 lg:grid-cols-2">
				<section class="flex min-w-0 flex-col gap-2">
					<div class="flex items-baseline justify-between gap-3">
						<h2 class="font-display text-lg font-semibold">{m.archetype_lists_title()}</h2>
						<!-- eslint-disable svelte/no-navigation-without-resolve -- listsHref resolves the decklists route and appends the archetype as a query string; the rule cannot see through the call -->
						<a
							class="inline-flex min-h-9 items-center text-sm text-primary hover:underline"
							href={listsHref}
						>
							{m.archetype_lists_all()}
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</div>
					{#if unreadable > 0}
						<p class="text-sm text-muted-foreground">
							{m.archetype_lists_unreadable({ count: unreadable })}
						</p>
					{/if}
					{@render listRows(30)}
				</section>
				<section class="flex min-w-0 flex-col gap-2">
					<div class="flex flex-wrap items-baseline justify-between gap-2">
						<h2 class="font-display text-lg font-semibold">{m.archetype_pilots_title()}</h2>
						{#if body.current.pilots}
							<span class="flex min-h-9 items-center text-sm text-muted-foreground tabular-nums">
								{m.archetype_pilots_palmares({
									top8: body.current.pilots.top8,
									titles: body.current.pilots.titles
								})}
							</span>
						{/if}
					</div>
					{@render pilotRows(30)}
					<p class="text-sm text-muted-foreground">{m.archetype_pilots_hint()}</p>
				</section>
			</div>
		{/if}
	{/if}
</div>
