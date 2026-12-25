<script lang="ts">
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { cardArtState } from '$lib/cards.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import type { Column } from '$lib/components/common/Table.svelte';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { cardFilters } from '$lib/card-filters';
	import { clearFiltersAction } from '$lib/list-query.svelte';
	import { formatCount, formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';
	import { percent } from '$lib/figures';

	type Entry = Registry['entries.entries.index']['types']['response']['data'][number];
	type Summary = Registry['entries.entries.summary']['types']['response']['data'];

	let { data }: PageProps = $props();

	$effect(() => {
		cardArtState.load();
	});

	// Not destructured: spreading an object with a getter reads it once and copies the
	// value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived([...cardFilters({ pinned: true }), ...deckFilters(query)]);
	const clearFilters = $derived(clearFiltersAction(filters, query, m.filters_clear()));

	/** How the lists on screen did, all together; see EntryManager.summary. */
	let summary = $state<Summary | null>(null);

	$effect(() => {
		const asked = query.param;
		if (!ready) return;
		let current = true;
		api
			.request('entries.entries.summary', { query: { q: asked } })
			.safe()
			.then(([result, error]) => {
				if (current) summary = error ? null : result.data;
			});
		return () => {
			current = false;
		};
	});

	let loadError = $state(false);

	async function loadMore(startIndex: number, count: number): Promise<Entry[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('entries.entries.index', { query: { page, perPage: count, q: query.param } })
			.safe();
		loadError = Boolean(error);
		return error ? [] : result.data;
	}

	const entryHref = (entry: Entry) =>
		resolve('/(site)/(public)/entries/[id]', { id: String(entry.id) });

	function recordOf(entry: Entry): string {
		if (!entry.record) return '';
		const { wins, losses, draws } = entry.record;
		return draws > 0 ? `${wins}-${losses}-${draws}` : `${wins}-${losses}`;
	}

	/** A column whose every cell would repeat the filter above it. */
	const formatSettled = $derived(ready && query.valueOf('format') !== undefined);

	const columns: Column<Entry>[] = $derived([
		{ key: 'deck', header: m.decklists_column_deck(), cell: deckCell },
		{
			key: 'rank',
			header: m.decklists_column_rank(),
			cell: rankCell,
			sortField: 'rank',
			align: 'right'
		},
		{ key: 'record', header: m.decklists_column_record(), cell: recordCell, align: 'right' },
		{ key: 'player', header: m.decklists_column_player(), cell: playerCell },
		{ key: 'event', header: m.decklists_column_event(), cell: eventCell, sortField: 'date' },
		...(formatSettled
			? []
			: [{ key: 'format', header: m.tournaments_column_format(), cell: formatCell }])
	]);
</script>

{#snippet deckCell(entry: Entry)}
	<a href={entryHref(entry)} class="flex min-w-0 hover:underline">
		<DeckName leader={entry.leader} base={entry.base} aspect={entry.aspect} />
	</a>
{/snippet}

{#snippet rankCell(entry: Entry)}
	<span class="whitespace-nowrap tabular-nums">
		<span class="font-display text-lg font-semibold">{entry.rank ?? '—'}</span>
		<span class="text-sm text-muted-foreground">
			{m.decklists_of_players({ players: entry.tournament.players })}
		</span>
	</span>
{/snippet}

{#snippet recordCell(entry: Entry)}
	<span class="tabular-nums">{recordOf(entry)}</span>
{/snippet}

{#snippet playerCell(entry: Entry)}
	<a
		href={resolve('/(site)/(public)/players/[id]', { id: String(entry.playerId) })}
		class="block max-w-[14rem] truncate hover:underline"
		title={entry.playerName}
	>
		{entry.playerName}
	</a>
{/snippet}

{#snippet eventCell(entry: Entry)}
	<a
		href={resolve('/(site)/(public)/tournaments/[id]', { id: String(entry.tournament.id) })}
		class="flex min-w-0 flex-col leading-tight hover:underline"
	>
		<span class="flex min-w-0 items-center gap-1.5">
			<CountryFlag country={entry.tournament.country} />
			<span class="truncate">{entry.tournament.name}</span>
		</span>
		<span class="text-xs text-muted-foreground tabular-nums">
			{formatDate(entry.tournament.date)}
		</span>
	</a>
{/snippet}

{#snippet formatCell(entry: Entry)}<FormatBadge format={entry.tournament.format} />{/snippet}

<!-- One destination per card on a phone, the list: the player and the event are both on
	 the page it opens. -->
{#snippet entryCard(entry: Entry)}
	<a href={entryHref(entry)} class="flex items-center gap-3 px-3 py-2">
		<span class="flex w-9 shrink-0 flex-col items-center leading-tight tabular-nums">
			<span class="font-display text-lg leading-6 font-semibold">{entry.rank ?? '—'}</span>
			<span class="text-xs text-muted-foreground">
				{m.decklists_of_players({ players: entry.tournament.players })}
			</span>
		</span>
		<DeckName leader={entry.leader} base={entry.base} aspect={entry.aspect} class="flex-1" />
		<span class="flex max-w-[40%] shrink-0 flex-col items-end leading-tight">
			<span class="font-medium tabular-nums">{recordOf(entry)}</span>
			<span class="max-w-full truncate text-xs text-muted-foreground">{entry.playerName}</span>
			<span class="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
				<CountryFlag country={entry.tournament.country} class="h-2.5 w-3.5" />
				{formatDate(entry.tournament.date)}
			</span>
		</span>
	</a>
{/snippet}

<div class="flex flex-col gap-5">
	<PageTitle
		title={m.decklists_title()}
		help={[{ label: m.decklists_with_card(), note: m.decklists_card_hint() }]}
	/>

	<FilterBar {filters} {query}>
		{#snippet aside()}
			{#if summary}
				<span class="tabular-nums">
					{m.decklists_summary_count({
						entries: formatCount(summary.entries)
					})}{#if summary.winPercentage !== null}<span
							title={m.matchups_record({
								wins: summary.wins,
								losses: summary.losses,
								draws: summary.draws
							})}
							>, <span class="font-semibold text-foreground">{percent(summary.winPercentage)}</span>
							{m.decklists_summary_won()}</span
						>{/if}
				</span>
			{/if}
		{/snippet}
	</FilterBar>

	<!-- Until the reader's own scope is known the table shows the server's answer, so the key
		 it was fetched under stands in. -->
	<InfiniteTable
		{columns}
		{loadMore}
		resetKey={ready ? query.param : data.q}
		initial={data.entries ?? undefined}
		initialKey={data.q}
		error={loadError}
		rowHeight={54}
		card={entryCard}
		cardHeight={70}
		emptyAction={clearFilters}
		sort={query.sort}
		onSort={(field) => query.toggleSort(field)}
	/>
</div>
