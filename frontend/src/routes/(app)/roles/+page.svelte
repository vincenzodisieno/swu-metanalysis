<script lang="ts">
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { toastState } from '$lib/toast.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
	import Menu from '$lib/components/common/Menu.svelte';
	import MenuItem from '$lib/components/common/MenuItem.svelte';
	import InfiniteTable from '$lib/components/common/InfiniteTable.svelte';
	import type { Column, FilterDef } from '$lib/components/common/Table.svelte';
	import type { Registry } from '$api-registry/schema';

	type Role = Registry['roles.roles.index']['types']['response']['data'][number];

	let loadError = $state(false);
	let pendingDelete = $state<Role | null>(null);
	let filterValues = $state<Record<string, string>>({});
	let reloadNonce = $state(0);

	const canManage = $derived(permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE));
	const filters: FilterDef[] = [{ key: 'search', label: m.common_search(), type: 'text' }];
	const resetKey = $derived(`${filterValues.search ?? ''}:${reloadNonce}`);

	async function loadMore(startIndex: number, count: number): Promise<Role[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('roles.roles.index', {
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

	async function confirmDelete() {
		if (!pendingDelete) return;
		const [, error] = await api
			.request('roles.roles.destroy', { params: { id: pendingDelete.id } })
			.safe();
		if (error) {
			toastState.error(m.common_error_generic());
		} else {
			toastState.success(m.toast_role_deleted());
			reloadNonce++;
		}
		pendingDelete = null;
	}
</script>

{#snippet nameCell(role: Role)}
	{role.name}
{/snippet}

{#snippet slugCell(role: Role)}
	<code class="text-xs">{role.slug}</code>
{/snippet}

{#snippet actionsCell(role: Role)}
	<div class="flex justify-end">
		<Menu>
			{#snippet trigger({ toggle })}
				<Button variant="ghost" size="icon" aria-label={m.common_actions()} onclick={toggle}>
					<EllipsisVertical class="size-5" aria-hidden="true" />
				</Button>
			{/snippet}
			{#snippet children({ close })}
				<MenuItem href={resolve('/(app)/roles/[id]/edit', { id: String(role.id) })}>
					<Pencil class="size-4 shrink-0" aria-hidden="true" />
					{m.common_edit()}
				</MenuItem>
				<MenuItem
					destructive
					onclick={() => {
						close();
						pendingDelete = role;
					}}
				>
					<Trash2 class="size-4 shrink-0" aria-hidden="true" />
					{m.common_delete()}
				</MenuItem>
			{/snippet}
		</Menu>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<div class="flex items-center justify-between">
		<h1 class="text-2xl font-bold tracking-tight">{m.roles_title()}</h1>
		{#if canManage}
			<Button href={resolve('/roles/new')} size="sm">{m.roles_new()}</Button>
		{/if}
	</div>

	<InfiniteTable
		columns={[
			{ key: 'name', header: m.roles_column_name(), cell: nameCell },
			{ key: 'slug', header: m.roles_column_slug(), cell: slugCell },
			...(canManage
				? [
						{
							key: 'actions',
							header: '',
							cell: actionsCell,
							class: 'text-right'
						} satisfies Column<Role>
					]
				: [])
		]}
		{loadMore}
		{resetKey}
		error={loadError}
		{filters}
		{filterValues}
		onFilterChange={(values) => (filterValues = values)}
	/>
</div>

{#if pendingDelete}
	<ConfirmDialog
		open={pendingDelete !== null}
		title={m.common_delete_confirm_title({ item: pendingDelete.name })}
		message={m.common_delete_confirm_message()}
		destructive
		onConfirm={confirmDelete}
		onCancel={() => (pendingDelete = null)}
	/>
{/if}
