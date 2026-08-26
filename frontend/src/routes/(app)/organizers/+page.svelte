<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import { createListQuery, type FilterDescriptor } from '$lib/list-query.svelte';
	import type { Registry } from '$api-registry/schema';

	type Organizer = Registry['organizers.organizers.index']['types']['response']['data'][number];

	let loadError = $state(false);

	const query = createListQuery();
	const filters: FilterDescriptor[] = [{ field: 'name', label: m.filter_name(), type: 'text' }];

	async function loadMore(startIndex: number, count: number): Promise<Organizer[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('organizers.organizers.index', {
				query: { page, perPage: count, q: query.param }
			})
			.safe();

		if (error) {
			loadError = true;
			return [];
		}
		loadError = false;
		return result.data;
	}

	const href = (row: Organizer) => resolve('/(app)/organizers/[id]', { id: String(row.id) });
</script>

{#snippet nameCell(row: Organizer)}
	<span class="truncate font-medium" title={row.name}>{row.name}</span>
{/snippet}

{#snippet tournamentsCell(row: Organizer)}
	<span class="tabular-nums">{row.tournaments}</span>
{/snippet}

<!-- The number the page is for. Coloured only when there is something to act on,
	 so a shop that finalises everything reads as quiet rather than as a zero
	 competing for attention with the ones that do not. -->
{#snippet pendingCell(row: Organizer)}
	{#if row.withoutStandings > 0}
		<span class="text-warning tabular-nums">{row.withoutStandings}</span>
	{:else}
		<span class="text-muted-foreground tabular-nums">0</span>
	{/if}
{/snippet}

{#snippet viewCell(row: Organizer)}
	<Button variant="ghost" size="sm" href={href(row)}>
		{#snippet trailingIcon()}<ChevronRight class="size-4" aria-hidden="true" />{/snippet}
		<span class="sr-only sm:not-sr-only">{m.common_view()}</span>
	</Button>
{/snippet}

{#snippet organizerCard(row: Organizer)}
	<a href={href(row)} class="flex flex-col gap-1 p-3.5">
		<span class="truncate text-base font-semibold">{row.name}</span>
		<span class="flex flex-wrap items-center gap-x-4 text-sm text-muted-foreground">
			<span class="tabular-nums">{m.organizers_events({ count: row.tournaments })}</span>
			{#if row.withoutStandings > 0}
				<span class="text-warning tabular-nums">
					{m.organizers_pending({ count: row.withoutStandings })}
				</span>
			{/if}
		</span>
	</a>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.organizers_title()} />

	<p class="text-sm text-muted-foreground">{m.organizers_intro()}</p>

	<FilterBar {filters} {query} />

	<InfiniteTable
		columns={[
			{ key: 'name', header: m.organizers_column_name(), cell: nameCell, sortField: 'name' },
			{ key: 'tournaments', header: m.organizers_column_events(), cell: tournamentsCell },
			{ key: 'pending', header: m.organizers_column_pending(), cell: pendingCell },
			{ key: 'view', header: '', cell: viewCell, class: 'text-right' }
		]}
		{loadMore}
		error={loadError}
		resetKey={query.param}
		card={organizerCard}
		cardHeight={84}
	/>
</div>
