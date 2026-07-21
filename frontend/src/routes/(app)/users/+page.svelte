<script lang="ts">
	import { resolve } from '$app/paths';
	import { usersService } from '$lib/services/users.service';
	import { toastState } from '$lib/toast.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
	import Menu from '$lib/components/common/Menu.svelte';
	import MenuItem from '$lib/components/common/MenuItem.svelte';
	import Table, { type Column, type FilterDef } from '$lib/components/common/Table.svelte';
	import type { Registry } from '$api-registry/schema';

	type IndexResponse = Registry['users.users.index']['types']['response'];
	type User = IndexResponse['data'][number];
	type Meta = IndexResponse['metadata'];

	let page = $state(1);
	let users = $state<User[]>([]);
	let meta = $state<Meta | null>(null);
	let loading = $state(true);
	let loadError = $state(false);
	let pendingDelete = $state<User | null>(null);
	let filterValues = $state<Record<string, string>>({});

	const canManage = $derived(permissionsState.has(PERMISSION_SLUGS.USERS_MANAGE));

	const filters: FilterDef[] = [{ key: 'search', label: m.common_search(), type: 'text' }];

	async function load() {
		loading = true;
		loadError = false;
		const [result, error] = await usersService.list({
			page,
			search: filterValues.search || undefined
		});
		loading = false;

		if (error) {
			loadError = true;
			return;
		}
		users = result.data;
		meta = result.metadata;
	}

	$effect(() => {
		load();
	});

	async function confirmDelete() {
		if (!pendingDelete) return;
		const [, error] = await usersService.remove(pendingDelete.id);
		if (error) {
			toastState.error(m.common_error_generic());
		} else {
			toastState.success(m.toast_user_deleted());
			await load();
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
					<svg
						xmlns="http://www.w3.org/2000/svg"
						viewBox="0 0 24 24"
						fill="currentColor"
						class="h-5 w-5"
					>
						<circle cx="12" cy="5" r="1.5" />
						<circle cx="12" cy="12" r="1.5" />
						<circle cx="12" cy="19" r="1.5" />
					</svg>
				</Button>
			{/snippet}
			{#snippet children({ close })}
				<MenuItem href={resolve('/(app)/users/[id]/edit', { id: String(user.id) })}>
					{m.common_edit()}
				</MenuItem>
				<MenuItem
					destructive
					onclick={() => {
						close();
						pendingDelete = user;
					}}
				>
					{m.common_delete()}
				</MenuItem>
			{/snippet}
		</Menu>
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<div class="flex items-center justify-between">
		<h1 class="text-2xl font-bold tracking-tight">{m.users_title()}</h1>
		{#if canManage}
			<Button href={resolve('/users/new')} size="sm">{m.users_new()}</Button>
		{/if}
	</div>

	<Table
		columns={[
			{ key: 'name', header: m.users_column_name(), cell: nameCell },
			{ key: 'email', header: m.users_column_email(), cell: emailCell },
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
		rows={users}
		rowKey={(user) => user.id}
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
