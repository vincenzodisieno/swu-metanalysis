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
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import { createListQuery, type FilterDescriptor } from '$lib/list-query.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import type { Column } from '$lib/components/common/Table.svelte';
	import type { Registry } from '$api-registry/schema';

	type User = Registry['users.users.index']['types']['response']['data'][number];

	let loadError = $state(false);
	let pendingDelete = $state<User | null>(null);
	let reloadNonce = $state(0);

	const canManage = $derived(permissionsState.has(PERMISSION_SLUGS.USERS_MANAGE));
	const query = createListQuery();
	// A delete has to restart the list too, so the reset key carries both.
	const resetKey = $derived(`${reloadNonce}|${query.param}`);

	const filters: FilterDescriptor[] = [
		{ field: 'fullName', label: m.filter_name(), type: 'text' },
		{ field: 'email', label: m.filter_email(), type: 'text' }
	];

	async function loadMore(startIndex: number, count: number): Promise<User[]> {
		const page = Math.floor(startIndex / count) + 1;
		const [result, error] = await api
			.request('users.users.index', {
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

	async function confirmDelete() {
		if (!pendingDelete) return;
		const [, error] = await api
			.request('users.users.destroy', { params: { id: pendingDelete.id } })
			.safe();
		if (error) {
			toastState.error(m.common_error_generic());
		} else {
			toastState.success(m.toast_user_deleted());
			reloadNonce++;
		}
		pendingDelete = null;
	}
</script>

{#snippet nameCell(user: User)}
	{user.fullName ?? '—'}
{/snippet}

{#snippet emailCell(user: User)}
	{user.email}
{/snippet}

{#snippet actionsCell(user: User)}
	<div class="flex justify-end">
		<Menu>
			{#snippet trigger({ toggle })}
				<Button variant="ghost" size="icon" aria-label={m.common_actions()} onclick={toggle}>
					<EllipsisVertical class="size-5" aria-hidden="true" />
				</Button>
			{/snippet}
			{#snippet children({ close })}
				<MenuItem href={resolve('/(site)/(admin)/users/[id]/edit', { id: String(user.id) })}>
					<Pencil class="size-4 shrink-0" aria-hidden="true" />
					{m.common_edit()}
				</MenuItem>
				<MenuItem
					destructive
					onclick={() => {
						close();
						pendingDelete = user;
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
		<PageTitle title={m.users_title()} />
		{#if canManage}
			<Button href={resolve('/users/new')} size="sm">{m.users_new()}</Button>
		{/if}
	</div>

	<FilterBar {filters} {query} />

	<InfiniteTable
		columns={[
			{ key: 'name', header: m.users_column_name(), cell: nameCell, sortField: 'fullName' },
			{ key: 'email', header: m.users_column_email(), cell: emailCell, sortField: 'email' },
			...(canManage
				? [
						{
							key: 'actions',
							header: '',
							cell: actionsCell,
							class: 'text-right'
						} satisfies Column<User>
					]
				: [])
		]}
		{loadMore}
		{resetKey}
		error={loadError}
		sort={query.sort}
		onSort={(field) => query.toggleSort(field)}
	/>
</div>

{#if pendingDelete}
	<ConfirmDialog
		open={pendingDelete !== null}
		title={m.common_delete_confirm_title({ item: pendingDelete.fullName ?? pendingDelete.email })}
		message={m.common_delete_confirm_message()}
		destructive
		onConfirm={confirmDelete}
		onCancel={() => (pendingDelete = null)}
	/>
{/if}
