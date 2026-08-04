<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import type { FilterDef } from '$lib/components/common/Table.svelte';
	import type { Registry } from '$api-registry/schema';

	type Tournament = Registry['tournaments.tournaments.index']['types']['response']['data'][number];

	let loadError = $state(false);
	let filterValues = $state<Record<string, string>>({});

	const filters: FilterDef[] = [{ key: 'search', label: m.common_search(), type: 'text' }];

	const resetKey = $derived(filterValues.search ?? '');

	async function loadMore(startIndex: number, count: number): Promise<Tournament[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('tournaments.tournaments.index', {
				query: {
					page,
					perPage: count,
					search: filterValues.search || undefined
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
		{filterValues}
		onFilterChange={(values) => (filterValues = values)}
	/>
</div>
