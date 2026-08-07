<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Card from '$lib/components/common/Card.svelte';
	import RoleForm from '$lib/components/roles/RoleForm.svelte';
	import { createRoleForm } from '$lib/components/roles/role-form.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import { m } from '$lib/paraglide/messages';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	const form = createRoleForm();

	$effect(() => {
		if (!permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)) goto(resolve('/roles'));
	});
</script>

{#if permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)}
	<div class="mx-auto flex max-w-md flex-col gap-6">
		<PageTitle title={m.roles_new_title()} back={resolve('/roles')} backLabel={m.roles_back()} />
		<Card>
			<RoleForm {form} />
		</Card>
	</div>
{/if}
