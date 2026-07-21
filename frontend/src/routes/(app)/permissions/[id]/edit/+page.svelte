<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { permissionsService } from '$lib/services/permissions.service';
	import Card from '$lib/components/common/Card.svelte';
	import PermissionForm from '$lib/components/permissions/PermissionForm.svelte';
	import { createPermissionForm } from '$lib/components/permissions/permission-form.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import { m } from '$lib/paraglide/messages';

	const id = Number(page.params.id);

	let form = $state<ReturnType<typeof createPermissionForm> | null>(null);
	let loadError = $state<string | null>(null);

	$effect(() => {
		if (!permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)) goto(resolve('/permissions'));
	});

	$effect(() => {
		permissionsService.get(id).then(([result, error]) => {
			if (error) {
				loadError = m.common_error_loading();
				return;
			}
			form = createPermissionForm({ id, name: result.data.name, slug: result.data.slug });
		});
	});
</script>

{#if permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)}
	<div class="mx-auto flex max-w-md flex-col gap-6">
		<h1 class="text-2xl font-bold tracking-tight">{m.permissions_edit_title()}</h1>
		<Card>
			{#if loadError}
				<p class="text-sm text-destructive">{loadError}</p>
			{:else if form}
				<PermissionForm {form} />
			{:else}
				<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
			{/if}
		</Card>
	</div>
{/if}
