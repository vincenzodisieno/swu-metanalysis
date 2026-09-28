<script lang="ts">
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Store from '@lucide/svelte/icons/store';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Badge from '$lib/components/common/Badge.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import { createListQuery, type FilterDescriptor } from '$lib/list-query.svelte';
	import type { Registry } from '$api-registry/schema';

	type Organizer = Registry['organizers.organizers.index']['types']['response']['data'][number];

	let loadError = $state(false);

	const query = createListQuery();
	const filters: FilterDescriptor[] = [
		{ field: 'name', label: m.filter_name(), type: 'text' },
		{
			field: 'standings',
			label: m.filter_standings(),
			type: 'autocomplete',
			options: [
				{ value: 'pending', label: m.organizers_standings_pending() },
				{ value: 'complete', label: m.organizers_standings_complete() }
			]
		}
	];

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

	const href = (row: Organizer) =>
		resolve('/(site)/(public)/organizers/[id]', { id: String(row.id) });
</script>

<!-- L'insegna occupa uno slot fisso come l'avatar nella lista giocatori, così
	 ogni nome parte dalla stessa x qualunque sia la lunghezza del precedente. -->
{#snippet nameCell(row: Organizer)}
	<div class="flex min-w-0 items-center gap-3">
		<span
			class="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
		>
			<Store class="size-4" aria-hidden="true" />
		</span>
		<div class="flex min-w-0 flex-col leading-tight">
			<span class="font-medium">{row.name}</span>
			<span class="text-xs text-muted-foreground tabular-nums">
				{m.organizers_events({ count: row.tournaments })}
			</span>
		</div>
	</div>
{/snippet}

{#snippet tournamentsCell(row: Organizer)}
	<span class="tabular-nums">{row.tournaments}</span>
{/snippet}

<!-- The number the page is for. Coloured only when there is something to act on,
	 so a shop that finalises everything reads as quiet rather than as a zero
	 competing for attention with the ones that do not. -->
<!-- Un badge e non una cifra: chi apre questa pagina cerca gli organizzatori a
	 cui manca qualcosa, e uno zero in colonna compete per l'attenzione con i
	 numeri che invece la meritano. Chi è in pari non mostra niente. -->
{#snippet pendingCell(row: Organizer)}
	{#if row.withoutStandings > 0}
		<Badge variant="warning" class="gap-1.5">
			<TriangleAlert class="size-3" aria-hidden="true" />
			<span class="tabular-nums">{row.withoutStandings}</span>
		</Badge>
	{/if}
{/snippet}

{#snippet viewCell(row: Organizer)}
	<Button variant="ghost" size="sm" href={href(row)}>
		{#snippet trailingIcon()}<ChevronRight class="size-4" aria-hidden="true" />{/snippet}
		<span class="sr-only sm:not-sr-only">{m.common_view()}</span>
	</Button>
{/snippet}

{#snippet organizerCard(row: Organizer)}
	<a href={href(row)} class="flex items-center gap-3 p-3.5">
		<span
			class="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
		>
			<Store class="size-5" aria-hidden="true" />
		</span>
		<div class="flex min-w-0 flex-col gap-1">
			<span class="truncate text-base font-semibold">{row.name}</span>
			<span class="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
				<span class="tabular-nums">{m.organizers_events({ count: row.tournaments })}</span>
				{#if row.withoutStandings > 0}
					<span class="text-warning tabular-nums">
						{m.organizers_pending({ count: row.withoutStandings })}
					</span>
				{/if}
			</span>
		</div>
	</a>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.organizers_title()} />

	<p class="text-sm text-muted-foreground">{m.organizers_intro()}</p>

	<FilterBar {filters} {query} />

	<InfiniteTable
		columns={[
			{ key: 'name', header: m.organizers_column_name(), cell: nameCell, sortField: 'name' },
			{
				key: 'tournaments',
				header: m.organizers_column_events(),
				cell: tournamentsCell,
				sortField: 'tournaments',
				class: 'hidden sm:table-cell'
			},
			{
				key: 'pending',
				header: m.organizers_column_pending(),
				cell: pendingCell,
				sortField: 'withoutStandings'
			},
			{ key: 'view', header: '', cell: viewCell, class: 'text-right' }
		]}
		{loadMore}
		error={loadError}
		resetKey={query.param}
		card={organizerCard}
		cardHeight={84}
	/>
</div>
