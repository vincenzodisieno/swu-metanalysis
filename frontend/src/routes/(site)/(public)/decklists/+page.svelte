<script lang="ts">
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import type { PageProps } from './$types';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { clearFiltersAction } from '$lib/list-query.svelte';
	import { formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';

	type Entry = Registry['entries.entries.index']['types']['response']['data'][number];
	type Summary = Registry['entries.entries.summary']['types']['response']['data'];
	type CardOption = { id: number; name: string; subtitle: string | null; set: string };
	type ArchetypeOption = { id: string; name: string };

	let { data }: PageProps = $props();

	let loadError = $state(false);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters(query));
	const clearFilters = $derived(clearFiltersAction(filters, query, m.filters_clear()));

	let leader = $state<CardOption[]>([]);
	let base = $state<ArchetypeOption[]>([]);
	let withCard = $state<CardOption[]>([]);
	let withoutCard = $state<CardOption[]>([]);

	/**
	 * The two halves of an archetype, picked against the catalog rather than
	 * typed.
	 *
	 * They are not in the shared filter bar because they are not part of the
	 * reader's scope: a set or a format follows them from page to page, while
	 * "show me this leader" is a question asked once, here.
	 */
	function cardSearch(type: string) {
		return async (search: string): Promise<CardOption[]> => {
			const [result, error] = await api
				.request('cards.cards.search', { query: { q: search.trim(), types: type } })
				.safe();
			return error ? [] : result.data;
		};
	}

	/**
	 * The base is asked for as an archetype, not as a printing.
	 *
	 * Every set prints two common bases per aspect that only hold hit points, so
	 * picking Capital City answers with the decks that happened to register that
	 * card rather than with the Vigilance decks - and the reader is looking for
	 * the same thing the meta table ranks. Rare bases still name themselves, so
	 * they are in this list too.
	 */
	async function searchArchetypes(search: string): Promise<ArchetypeOption[]> {
		const [result, error] = await api
			.request('entries.entries.base_archetypes', { query: { q: search.trim() } })
			.safe();
		return error ? [] : result.data.map((name) => ({ id: name, name }));
	}

	const cardLabel = (card: CardOption) =>
		`${card.name}${card.subtitle ? ` | ${card.subtitle}` : ''}`;

	function pickLeader(selected: CardOption[]) {
		leader = selected;
		query.set('leaderCardId', 'eq', selected[0]?.id ?? null);
	}

	function pickBase(selected: ArchetypeOption[]) {
		base = selected;
		query.set('baseArchetype', 'eq', selected[0]?.id ?? null);
	}

	/*
	 * A card in the list, or not: the way to see the actual lists behind a
	 * card's edge on its archetype page, and who won with them.
	 */
	const anyCard = async (search: string): Promise<CardOption[]> => {
		const [result, error] = await api
			.request('cards.cards.search', { query: { q: search.trim() } })
			.safe();
		return error ? [] : result.data;
	};

	function pickWith(selected: CardOption[]) {
		withCard = selected;
		query.set('withCard', 'eq', selected[0]?.id ?? null);
	}

	function pickWithout(selected: CardOption[]) {
		withoutCard = selected;
		query.set('withoutCard', 'eq', selected[0]?.id ?? null);
	}

	/** How the lists on screen did, all together; see EntryManager.summary. */
	let summary = $state<Summary | null>(null);

	$effect(() => {
		const q = query.param;
		if (!ready) return;
		api
			.request('entries.entries.summary', { query: { q } })
			.safe()
			.then(([result, error]) => {
				summary = error ? null : result.data;
			});
	});

	// See the tournaments list: until the reader's own scope is known the table
	// still shows the server's answer, so the key it was fetched under stands in.
	const resetKey = $derived(ready ? query.param : data.q);

	async function loadMore(startIndex: number, count: number): Promise<Entry[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('entries.entries.index', { query: { page, perPage: count, q: query.param } })
			.safe();
		if (error) {
			loadError = true;
			return [];
		}
		loadError = false;
		return result.data;
	}

	$effect(() => {
		cardArtState.load();
	});
</script>

{#snippet deckCell(entry: Entry)}
	<!-- The deck is the link, rather than an "open" button in a last column:
		 that column sat past the right edge of the box on a laptop, which is a
		 primary action nobody can see. -->
	<a
		href={resolve('/(site)/(public)/entries/[id]', { id: String(entry.id) })}
		class="flex min-w-0 items-center gap-2 hover:underline"
	>
		<CardImage name={entry.leader} type="Leader" class="h-11 w-16 shrink-0 bg-muted" />
		<span class="flex min-w-0 flex-col">
			<span class="truncate text-sm font-medium" title={entry.leader}>{entry.leader}</span>
			<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
				<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(entry.aspect)}"></span>
				<span class="truncate">{entry.base}</span>
			</span>
		</span>
	</a>
{/snippet}

<!-- The player and the event are links of their own, not text beside one: a row
	 of this table names three things a reader might want to open, and only the
	 deck used to be reachable. -->
{#snippet playerCell(entry: Entry)}
	<a
		href={resolve('/(site)/(public)/players/[id]', { id: String(entry.playerId) })}
		class="block truncate hover:underline"
		title={entry.playerName}
	>
		{entry.playerName}
	</a>
{/snippet}

{#snippet eventCell(entry: Entry)}
	<a
		href={resolve('/(site)/(public)/tournaments/[id]', { id: String(entry.tournament.id) })}
		class="flex min-w-0 flex-col hover:underline"
	>
		<span class="truncate text-sm">{entry.tournament.name}</span>
		<span class="flex items-center gap-1.5 text-xs text-muted-foreground">
			<CountryFlag country={entry.tournament.country} />
			<span class="tabular-nums">{formatDate(entry.tournament.date)}</span>
		</span>
	</a>
{/snippet}

{#snippet formatCell(entry: Entry)}
	<FormatBadge format={entry.tournament.format} />
{/snippet}

{#snippet rankCell(entry: Entry)}
	<span class="flex flex-col">
		<span class="tabular-nums">{entry.rank ?? '—'}</span>
		<span class="text-xs text-muted-foreground tabular-nums">
			{m.decklists_of_players({ players: entry.tournament.players })}
		</span>
	</span>
{/snippet}

{#snippet cardsCell(entry: Entry)}
	<span class="tabular-nums">{entry.cardCount}</span>
{/snippet}

<!-- The same row, stacked, for a viewport that cannot hold five columns of it.
	 Deck first because that is what the page is a list of; the player and the
	 event are the caption under it.

	 Three links rather than one card-wide one: an anchor cannot be nested inside
	 an anchor, and the player and the event are worth opening from here too. The
	 leader art and name are the deck's link, which is the row's main action and
	 the largest target on the card. -->
{#snippet entryCard(entry: Entry)}
	<div class="flex items-start gap-3 p-3.5">
		<a
			href={resolve('/(site)/(public)/entries/[id]', { id: String(entry.id) })}
			class="flex min-w-0 flex-1 items-start gap-3"
		>
			<CardImage name={entry.leader} type="Leader" class="h-16 w-24 shrink-0 bg-muted" />
			<span class="flex min-w-0 flex-1 flex-col gap-1">
				<span class="truncate text-base font-semibold">{entry.leader}</span>
				<span class="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
					<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(entry.aspect)}"></span>
					<span class="truncate">{entry.base}</span>
				</span>
			</span>
		</a>
		<div class="flex shrink-0 flex-col items-end gap-1">
			<span class="text-base font-medium tabular-nums">
				{entry.rank ?? '—'}<span class="text-sm text-muted-foreground"
					>/{entry.tournament.players}</span
				>
			</span>
			<FormatBadge format={entry.tournament.format} />
			<span class="text-xs text-muted-foreground tabular-nums">
				{formatDate(entry.tournament.date)}
			</span>
		</div>
	</div>
	<div class="flex flex-col gap-1 px-3.5 pb-3.5">
		<a
			href={resolve('/(site)/(public)/players/[id]', { id: String(entry.playerId) })}
			class="truncate text-sm hover:underline"
		>
			{entry.playerName}
		</a>
		<a
			href={resolve('/(site)/(public)/tournaments/[id]', { id: String(entry.tournament.id) })}
			class="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground hover:underline"
		>
			<CountryFlag country={entry.tournament.country} />
			<span class="truncate">{entry.tournament.name}</span>
		</a>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.decklists_title()} subtitle={m.decklists_subtitle()} />

	<!-- Type-to-search against the catalog rather than a select of every
		 printing: there are hundreds of leaders and the list grows every set.

		 In a panel of its own, the same one the filter bar under it is drawn in,
		 and filling the row rather than stopping two thirds across: two half-width
		 boxes floating over a full-width panel read as a layout that slipped. -->
	<!-- Two to a row at every width, phones included: stacked, the pair cost most
		 of a phone screen above a list that was already short of room, and both
		 labels are one word. -->
	<div class="grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-3 sm:p-4">
		<Autocomplete
			label={m.decklists_leader()}
			single
			selected={leader}
			fetcher={cardSearch('Leader')}
			getId={(card: CardOption) => card.id}
			getLabel={cardLabel}
			placeholder={m.filters_search()}
			onchange={pickLeader}
		/>
		<Autocomplete
			label={m.decklists_base()}
			single
			selected={base}
			fetcher={searchArchetypes}
			getId={(archetype: ArchetypeOption) => archetype.id}
			getLabel={(archetype: ArchetypeOption) => archetype.name}
			placeholder={m.filters_search()}
			onchange={pickBase}
		/>
		<Autocomplete
			label={m.decklists_with_card()}
			single
			selected={withCard}
			fetcher={anyCard}
			getId={(card: CardOption) => card.id}
			getLabel={cardLabel}
			placeholder={m.filters_search()}
			onchange={pickWith}
		/>
		<Autocomplete
			label={m.decklists_without_card()}
			single
			selected={withoutCard}
			fetcher={anyCard}
			getId={(card: CardOption) => card.id}
			getLabel={cardLabel}
			placeholder={m.filters_search()}
			onchange={pickWithout}
		/>
		{#if withCard.length > 0 || withoutCard.length > 0}
			<p class="col-span-2 text-xs text-muted-foreground">{m.decklists_card_hint()}</p>
		{/if}
	</div>

	<FilterBar {filters} {query} />

	{#if summary}
		<p class="text-sm text-muted-foreground tabular-nums">
			{summary.winPercentage === null
				? m.decklists_summary_no_matches({ entries: summary.entries })
				: m.decklists_summary({
						entries: summary.entries,
						record: m.matchups_record({
							wins: summary.wins,
							losses: summary.losses,
							draws: summary.draws
						}),
						rate: summary.winPercentage.toFixed(1)
					})}
		</p>
	{/if}

	{#if ready}
		<InfiniteTable
			columns={[
				{ key: 'deck', header: m.decklists_column_deck(), cell: deckCell },
				{ key: 'player', header: m.decklists_column_player(), cell: playerCell },
				{ key: 'event', header: m.decklists_column_event(), cell: eventCell },
				{
					key: 'format',
					header: m.tournaments_column_format(),
					cell: formatCell,
					class: 'hidden md:table-cell'
				},
				{ key: 'rank', header: m.decklists_column_rank(), cell: rankCell, sortField: 'rank' },
				{
					key: 'cards',
					header: m.decklists_column_cards(),
					cell: cardsCell,
					class: 'hidden sm:table-cell'
				}
			]}
			{loadMore}
			{resetKey}
			initial={data.entries ?? undefined}
			initialKey={data.q}
			error={loadError}
			rowHeight={64}
			card={entryCard}
			cardHeight={160}
			emptyAction={clearFilters}
			sort={query.sort}
			onSort={(field) => query.toggleSort(field)}
		/>
	{/if}
</div>
