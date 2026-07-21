<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Card from '$lib/components/common/Card.svelte';
	import PermissionForm from '$lib/components/permissions/PermissionForm.svelte';
	import { createPermissionForm } from '$lib/components/permissions/permission-form.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import { m } from '$lib/paraglide/messages';

	const form = createPermissionForm();

	$effect(() => {
		if (!permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)) goto(resolve('/permissions'));
	});
</script>

{#if permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)}
	<div class="mx-auto flex max-w-md flex-col gap-6">
		<h1 class="text-2xl font-bold tracking-tight">{m.permissions_new_title()}</h1>
		<Card>
			<PermissionForm {form} />
		</Card>
	</div>
{/if}
