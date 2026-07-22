<script lang="ts">
	import { permissionsService } from '$lib/services/permissions.service';
	import { m } from '$lib/paraglide/messages';
	import Table, { type FilterDef } from '$lib/components/common/Table.svelte';
	import type { Registry } from '$api-registry/schema';

	type IndexResponse = Registry['permissions.permissions.index']['types']['response'];
	type Permission = IndexResponse['data'][number];
	type Meta = IndexResponse['metadata'];

	let page = $state(1);
	let permissions = $state<Permission[]>([]);
	let meta = $state<Meta | null>(null);
	let loading = $state(true);
	let loadError = $state(false);
	let filterValues = $state<Record<string, string>>({});

	const filters: FilterDef[] = [{ key: 'search', label: m.common_search(), type: 'text' }];

	async function load() {
		loading = true;
		loadError = false;
		const [result, error] = await permissionsService.list({
			page,
			search: filterValues.search || undefined
		});
		loading = false;

		if (error) {
			loadError = true;
			return;
		}
		permissions = result.data;
		meta = result.metadata;
	}

	$effect(() => {
		load();
	});
</script>

{#snippet nameCell(permission: Permission)}
	{permission.name}
{/snippet}

{#snippet slugCell(permission: Permission)}
	<code class="text-xs">{permission.slug}</code>
{/snippet}

<div class="flex flex-col gap-6">
	<h1 class="text-2xl font-bold tracking-tight">{m.permissions_title()}</h1>

	<Table
		columns={[
			{ key: 'name', header: m.permissions_column_name(), cell: nameCell },
			{ key: 'slug', header: m.permissions_column_slug(), cell: slugCell }
		]}
		rows={permissions}
		rowKey={(permission) => permission.id}
		{loading}
		error={loadError}
		{filters}
		{filterValues}
		onFilterChange={(values) => {
			filterValues = values;
			page = 1;
		}}
		page={meta ? meta.currentPage : undefined}
		lastPage={meta ? meta.lastPage : undefined}
		onPageChange={(next) => (page = next)}
	/>
</div>
