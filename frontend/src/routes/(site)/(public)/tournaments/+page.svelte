<script lang="ts">
	import { untrack } from 'svelte';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import Trophy from '@lucide/svelte/icons/trophy';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { cardArtState } from '$lib/cards.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import type { Column } from '$lib/components/common/Table.svelte';
	import InProgress from '$lib/components/tournaments/InProgress.svelte';
	import UpcomingEvents from '$lib/components/tournaments/UpcomingEvents.svelte';
	import { createScopedListQuery, tournamentFilters } from '$lib/facets.svelte';
	import { clearFiltersAction, type FilterDescriptor } from '$lib/list-query.svelte';
	import { formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';

	type Tournament = Registry['tournaments.tournaments.index']['types']['response']['data'][number];

	let { data }: PageProps = $props();

	$effect(() => {
		cardArtState.load();
	});

	const VIEWS = [
		{ id: 'played', label: m.tournaments_view_played(), icon: Trophy },
		{ id: 'upcoming', label: m.tournaments_view_upcoming(), icon: CalendarClock }
	];
	let view = $state(
		untrack(() => (page.url.searchParams.get('view') === 'upcoming' ? 'upcoming' : 'played'))
	);

	function show(id: string) {
		view = id;
		const url = new URL(window.location.href);
		if (id === 'upcoming') url.searchParams.set('view', id);
		else {
			url.searchParams.delete('view');
			url.searchParams.delete('country');
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with one search param changed
		goto(url, { keepFocus: true, noScroll: true, replaceState: true });
	}

	// Not destructured: spreading an object with a getter reads it once, and `ready`
	// would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters: FilterDescriptor[] = $derived([
		{ field: 'location', label: m.tournaments_find(), type: 'text' },
		...tournamentFilters(query)
	]);
	const clearFilters = $derived(clearFiltersAction(filters, query, m.filters_clear()));

	let loadError = $state(false);

	async function loadMore(startIndex: number, count: number): Promise<Tournament[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('tournaments.tournaments.index', { query: { page, perPage: count, q: query.param } })
			.safe();
		loadError = Boolean(error);
		return error ? [] : result.data;
	}

	const eventHref = (event: Tournament) =>
		resolve('/(site)/(public)/tournaments/[id]', { id: String(event.id) });

	/** "Shop, town, country": the country is already the flag. */
	function townOf(event: Tournament): string {
		const parts = (event.location ?? '').split(',').map((part) => part.trim());
		if (parts.length > 1 && parts.at(-1) === event.country) parts.pop();
		return parts.reverse().join(' · ');
	}

	/** Below this a handful of late lists; above it, the event says little about the meta. */
	const MANY_MISSING = 0.1;
	/** Limited publishes no lists at all, so there none of them is missing. */
	const lacksLists = (event: Tournament) =>
		event.format !== 'Limited' && event.missingDecks > event.players * MANY_MISSING;

	/** A column whose every cell would repeat the filter above it. */
	const settled = (field: string) => ready && query.valueOf(field) !== undefined;

	const columns: Column<Tournament>[] = $derived([
		{ key: 'date', header: m.tournaments_column_date(), cell: dateCell, sortField: 'date' },
		{ key: 'type', header: m.tournaments_column_type(), cell: eventCell, sortField: 'type' },
		{
			key: 'players',
			header: m.tournaments_column_players(),
			cell: playersCell,
			sortField: 'players',
			align: 'right'
		},
		{ key: 'winner', header: m.tournaments_column_winner(), cell: winnerCell },
		...(settled('format')
			? []
			: [
					{
						key: 'format',
						header: m.tournaments_column_format(),
						cell: formatCell,
						sortField: 'format'
					}
				]),
		...(settled('set')
			? []
			: [
					{
						key: 'set',
						header: m.tournaments_column_set(),
						cell: setCell,
						class: 'hidden lg:table-cell',
						sortField: 'set'
					}
				])
	]);
</script>

{#snippet dateCell(event: Tournament)}
	<span class="whitespace-nowrap text-muted-foreground tabular-nums">{formatDate(event.date)}</span>
{/snippet}

{#snippet eventCell(event: Tournament)}
	<a href={eventHref(event)} class="flex min-w-0 flex-col leading-tight hover:underline">
		<span class="flex min-w-0 items-center gap-1.5 font-medium">
			<CountryFlag country={event.country} />
			<span class="whitespace-nowrap">{event.type}</span>
		</span>
		<span class="max-w-[22rem] truncate text-xs text-muted-foreground" title={event.location}>
			{townOf(event)}
		</span>
	</a>
{/snippet}

{#snippet playersCell(event: Tournament)}
	<span class="font-medium tabular-nums">{event.players}</span>
	{#if lacksLists(event)}
		<span class="block text-xs whitespace-nowrap text-warning tabular-nums">
			{m.tournaments_missing({ lists: event.missingDecks })}
		</span>
	{/if}
{/snippet}

{#snippet formatCell(event: Tournament)}<FormatBadge format={event.format} />{/snippet}

{#snippet setCell(event: Tournament)}<span class="text-sm">{event.set}</span>{/snippet}

<!-- Empty where the standings were never imported, rather than a dash that would read as
	 "nobody won". An event still being played says so: whoever leads has won nothing. -->
{#snippet winnerCell(event: Tournament)}
	{#if !event.finished}
		<InProgress class="text-sm" />
	{:else if event.winner}
		{@const winner = event.winner}
		<div class="flex min-w-0 items-center gap-3">
			<a href={archetypePath(winner.leader, winner.base)} class="flex w-56 min-w-0 hover:underline">
				<DeckName leader={winner.leader} base={winner.base} aspect={winner.aspect} size="sm" />
			</a>
			<a
				class="min-w-0 truncate text-sm hover:underline"
				href={resolve('/(site)/(public)/players/[id]', { id: String(winner.playerId) })}
			>
				{winner.playerName}
			</a>
		</div>
	{/if}
{/snippet}

{#snippet eventCard(event: Tournament)}
	<a href={eventHref(event)} class="flex flex-col gap-2 px-3 py-2.5">
		<span class="flex items-start justify-between gap-3">
			<span class="flex min-w-0 flex-col leading-tight">
				<span class="flex min-w-0 items-center gap-1.5 font-medium">
					<CountryFlag country={event.country} />
					<span class="truncate">{event.type}</span>
				</span>
				<span class="truncate text-xs text-muted-foreground">{townOf(event)}</span>
			</span>
			<span
				class="flex shrink-0 flex-col items-end text-xs leading-tight text-muted-foreground tabular-nums"
			>
				<span class="text-sm">{formatDate(event.date)}</span>
				<span>
					{m.weekly_players({ players: event.players })}{settled('format')
						? ''
						: ` · ${event.format}`}
				</span>
			</span>
		</span>
		{#if !event.finished}
			<InProgress class="text-sm" />
		{:else if event.winner}
			{@const winner = event.winner}
			<span class="flex items-center justify-between gap-3">
				<DeckName leader={winner.leader} base={winner.base} aspect={winner.aspect} size="sm" />
				<span class="min-w-0 truncate text-sm">{winner.playerName}</span>
			</span>
		{/if}
	</a>
{/snippet}

<div class="flex flex-col gap-5">
	<PageTitle title={m.tournaments_title()}>
		{#snippet actions()}
			<Segmented label={m.tournaments_title()} segments={VIEWS} value={view} onchange={show} />
		{/snippet}
	</PageTitle>

	{#if view === 'upcoming'}
		<UpcomingEvents />
	{:else}
		<FilterBar {filters} {query}>
			{#snippet aside()}<CoverageNote q={query.param} />{/snippet}
		</FilterBar>

		<!-- Until the reader's own scope is known the list is still the server's answer, so
			 `resetKey` stands in with the key it was fetched under: without that the table
			 resets once on mount and throws those rows away. -->
		<InfiniteTable
			{columns}
			{loadMore}
			error={loadError}
			initial={data.tournaments ?? undefined}
			initialKey={data.q}
			resetKey={ready ? query.param : data.q}
			rowHeight={52}
			card={eventCard}
			cardHeight={92}
			emptyAction={clearFilters}
			sort={query.sort}
			onSort={(field) => query.toggleSort(field)}
		/>
	{/if}
</div>
