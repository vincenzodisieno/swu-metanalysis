<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import Card from '$lib/components/common/Card.svelte';
	import RoleForm from '$lib/components/roles/RoleForm.svelte';
	import { createRoleForm } from '$lib/components/roles/role-form.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import { m } from '$lib/paraglide/messages';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	const id = Number(page.params.id);

	let form = $state<ReturnType<typeof createRoleForm> | null>(null);
	let loadError = $state<string | null>(null);

	$effect(() => {
		if (!permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)) goto(resolve('/roles'));
	});

	$effect(() => {
		api
			.request('roles.roles.show', { params: { id } })
			.safe()
			.then(([result, error]) => {
				if (error) {
					loadError = m.common_error_loading();
					return;
				}
				form = createRoleForm({
					id,
					name: result.data.name,
					slug: result.data.slug,
					permissions: result.data.permissions
				});
			});
	});
</script>

{#if permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)}
	<div class="mx-auto flex max-w-md flex-col gap-6">
		<PageTitle title={m.roles_edit_title()} back={resolve('/roles')} backLabel={m.roles_back()} />
		<Card>
			{#if loadError}
				<p class="text-sm text-destructive">{loadError}</p>
			{:else if form}
				<RoleForm {form} />
			{:else}
				<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
			{/if}
		</Card>
	</div>
{/if}
