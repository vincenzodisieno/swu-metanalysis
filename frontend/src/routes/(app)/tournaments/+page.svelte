<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import { facetsState, createScopedListQuery } from '$lib/facets.svelte';
	import type { FilterDescriptor } from '$lib/list-query.svelte';
	import { formatDate } from '$lib/utils';
	import type { Registry } from '$api-registry/schema';

	type Tournament = Registry['tournaments.tournaments.index']['types']['response']['data'][number];

	let loadError = $state(false);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false. The table is
	// held back until it turns true, so it never fetches the unfiltered archive
	// first and replaces it a moment later.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters: FilterDescriptor[] = $derived([
		{ field: 'set', label: m.filter_set(), type: 'autocomplete', options: facetsState.sets },
		{
			field: 'format',
			label: m.filter_format(),
			type: 'autocomplete',
			options: facetsState.formats
		},
		{
			field: 'country',
			label: m.filter_country(),
			type: 'autocomplete',
			options: facetsState.countries
		},
		{ field: 'type', label: m.filter_type(), type: 'autocomplete', options: facetsState.types },
		{ field: 'date', label: m.filter_date(), type: 'dateRange' }
	]);

	async function loadMore(startIndex: number, count: number): Promise<Tournament[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('tournaments.tournaments.index', {
				query: {
					page,
					perPage: count,
					q: query.param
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
	{formatDate(t.date)}
{/snippet}
{#snippet typeCell(t: Tournament)}
	{t.type}
{/snippet}
{#snippet formatCell(t: Tournament)}
	<FormatBadge format={t.format} />
{/snippet}
{#snippet countryCell(t: Tournament)}
	<span class="flex min-w-0 items-center gap-1.5">
		<CountryFlag country={t.country} />
		<span class="truncate" title={t.country}>{t.country}</span>
	</span>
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
	<PageTitle title={m.tournaments_title()} />

	<FilterBar {filters} {query} />

	<InfiniteTable
		columns={[
			{ key: 'date', header: m.tournaments_column_date(), cell: dateCell, sortField: 'date' },
			{ key: 'type', header: m.tournaments_column_type(), cell: typeCell, sortField: 'type' },
			{
				key: 'format',
				header: m.tournaments_column_format(),
				cell: formatCell,
				sortField: 'format'
			},
			{
				key: 'country',
				header: m.tournaments_column_country(),
				cell: countryCell,
				sortField: 'country'
			},
			{
				key: 'players',
				header: m.tournaments_column_players(),
				cell: playersCell,
				sortField: 'players'
			},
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
				class: 'hidden lg:table-cell',
				sortField: 'set'
			},
			{ key: 'view', header: '', cell: viewCell, class: 'text-right' }
		]}
		{loadMore}
		error={loadError}
		resetKey={ready ? query.param : null}
		sort={query.sort}
		onSort={(field) => query.toggleSort(field)}
	/>
</div>
