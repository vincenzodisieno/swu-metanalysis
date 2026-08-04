<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import type { FilterModifier } from '$lib/components/common/FilterChips.svelte';
	import type { FilterDef } from '$lib/components/common/Table.svelte';
	import type { Registry } from '$api-registry/schema';

	type Tournament = Registry['tournaments.tournaments.index']['types']['response']['data'][number];

	let loadError = $state(false);
	let filterValues = $state<Record<string, string>>({});

	const filters: FilterDef[] = [{ key: 'search', label: m.common_search(), type: 'text' }];

	/*
	 * The cuts an analyst actually makes on a tournament list: which format,
	 * whether the event was big enough for its results to carry, and whether
	 * every deck in it was published (an event missing half its lists skews any
	 * meta share computed from it).
	 */
	const modifiers: FilterModifier[] = [
		{ key: 'premier', label: m.filters_premier(), query: { format: 'Premier' } },
		{ key: 'eternal', label: m.filters_eternal(), query: { format: 'Eternal' } },
		{
			key: 'large',
			label: m.filters_large_events(),
			hint: m.filters_large_events_hint(),
			query: { minPlayers: '64' }
		},
		{
			key: 'complete',
			label: m.filters_complete_decks(),
			hint: m.filters_complete_decks_hint(),
			query: { completeDecks: 'true' }
		}
	];

	// Every filter value participates, so toggling a chip refetches from page 1.
	const resetKey = $derived(JSON.stringify(filterValues));

	async function loadMore(startIndex: number, count: number): Promise<Tournament[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('tournaments.tournaments.index', {
				query: {
					page,
					perPage: count,
					search: filterValues.search || undefined,
					// The chips only ever set a real format, but the values map is
					// plain strings, so the union has to be re-asserted here.
					format: (filterValues.format || undefined) as Tournament['format'] | undefined,
					minPlayers: filterValues.minPlayers ? Number(filterValues.minPlayers) : undefined,
					completeDecks: filterValues.completeDecks === 'true' ? true : undefined
				}
			})
			.safe();
		if (error) {
			loadError = true;
			return [];
		}
		loadError = false;
		return result.data;
	}
</script>

{#snippet dateCell(t: Tournament)}
	{t.date?.slice(0, 10) ?? '—'}
{/snippet}
{#snippet typeCell(t: Tournament)}
	{t.type}
{/snippet}
{#snippet formatCell(t: Tournament)}
	<FormatBadge format={t.format} />
{/snippet}
{#snippet countryCell(t: Tournament)}
	{t.country}
{/snippet}
{#snippet playersCell(t: Tournament)}
	{t.players}
{/snippet}
{#snippet missingCell(t: Tournament)}
	<!-- Missing decklists are the one number here that asks for action, so it is
		 the one that gets a colour when it is not zero. -->
	<span class="tabular-nums {t.missingDecks === 0 ? 'text-muted-foreground' : 'text-warning'}">
		{t.missingDecks}/{t.players}
	</span>
{/snippet}
{#snippet setCell(t: Tournament)}
	<code class="text-xs">{t.set}</code>
{/snippet}
{#snippet viewCell(t: Tournament)}
	<div class="flex justify-end">
		<Button
			variant="ghost"
			size="sm"
			href={resolve('/(app)/tournaments/[id]', { id: String(t.id) })}
		>
			{m.common_view()}
			{#snippet trailingIcon()}
				<ChevronRight class="size-4" aria-hidden="true" />
			{/snippet}
		</Button>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<h1 class="text-2xl font-bold tracking-tight">{m.tournaments_title()}</h1>

	<InfiniteTable
		columns={[
			{ key: 'date', header: m.tournaments_column_date(), cell: dateCell },
			{
				key: 'type',
				header: m.tournaments_column_type(),
				cell: typeCell,
				class: 'hidden sm:table-cell'
			},
			{ key: 'format', header: m.tournaments_column_format(), cell: formatCell },
			{
				key: 'country',
				header: m.tournaments_column_country(),
				cell: countryCell,
				class: 'hidden lg:table-cell'
			},
			{ key: 'players', header: m.tournaments_column_players(), cell: playersCell },
			{
				key: 'missing',
				header: m.tournaments_column_missing(),
				cell: missingCell,
				class: 'hidden md:table-cell'
			},
			{
				key: 'set',
				header: m.tournaments_column_set(),
				cell: setCell,
				class: 'hidden lg:table-cell'
			},
			{ key: 'view', header: '', cell: viewCell, class: 'text-right' }
		]}
		{loadMore}
		{resetKey}
		error={loadError}
		{filters}
		{modifiers}
		{filterValues}
		onFilterChange={(values) => (filterValues = values)}
	/>
</div>
