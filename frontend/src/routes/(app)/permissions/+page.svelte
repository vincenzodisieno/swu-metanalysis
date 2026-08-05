<script lang="ts">
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import { createListQuery, type FilterDescriptor } from '$lib/list-query.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import type { Registry } from '$api-registry/schema';

	type Permission = Registry['permissions.permissions.index']['types']['response']['data'][number];

	let loadError = $state(false);

	const query = createListQuery();

	const filters: FilterDescriptor[] = [
		{ field: 'name', label: m.filter_name(), type: 'text' },
		{ field: 'slug', label: m.filter_slug(), type: 'text' }
	];

	async function loadMore(startIndex: number, count: number): Promise<Permission[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('permissions.permissions.index', {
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
</script>

{#snippet nameCell(permission: Permission)}
	{permission.name}
{/snippet}

{#snippet slugCell(permission: Permission)}
	<code class="text-xs">{permission.slug}</code>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.permissions_title()} />

	<FilterBar {filters} {query} />

	<InfiniteTable
		columns={[
			{ key: 'name', header: m.permissions_column_name(), cell: nameCell, sortField: 'name' },
			{ key: 'slug', header: m.permissions_column_slug(), cell: slugCell, sortField: 'slug' }
		]}
		{loadMore}
		error={loadError}
		resetKey={query.param}
		sort={query.sort}
		onSort={(field) => query.toggleSort(field)}
	/>
</div>
