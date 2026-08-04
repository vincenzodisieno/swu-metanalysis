<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import type { FilterDef } from '$lib/components/common/Table.svelte';
	import type { Registry } from '$api-registry/schema';

	type Player = Registry['players.players.index']['types']['response']['data'][number];

	let loadError = $state(false);
	let filterValues = $state<Record<string, string>>({});

	const filters: FilterDef[] = [{ key: 'search', label: m.common_search(), type: 'text' }];
	const resetKey = $derived(filterValues.search ?? '');

	async function loadMore(startIndex: number, count: number): Promise<Player[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('players.players.index', {
				query: { page, perPage: count, search: filterValues.search || undefined }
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

{#snippet nameCell(p: Player)}
	{p.name}
{/snippet}
{#snippet tournamentsCell(p: Player)}
	{p.tournamentCount}
{/snippet}
{#snippet viewCell(p: Player)}
	<div class="flex justify-end">
		<Button variant="ghost" size="sm" href={resolve('/(app)/players/[id]', { id: String(p.id) })}>
			{m.common_view()}
			{#snippet trailingIcon()}
				<ChevronRight class="size-4" aria-hidden="true" />
			{/snippet}
		</Button>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<h1 class="text-2xl font-bold tracking-tight">{m.players_title()}</h1>

	<InfiniteTable
		columns={[
			{ key: 'name', header: m.players_column_name(), cell: nameCell },
			{ key: 'tournaments', header: m.players_column_tournaments(), cell: tournamentsCell },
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
