<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import Card from '$lib/components/common/Card.svelte';
	import UserForm from '$lib/components/users/UserForm.svelte';
	import { createUserForm } from '$lib/components/users/user-form.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import { m } from '$lib/paraglide/messages';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	const id = Number(page.params.id);

	let form = $state<ReturnType<typeof createUserForm> | null>(null);
	let loadError = $state<string | null>(null);

	$effect(() => {
		if (!permissionsState.has(PERMISSION_SLUGS.USERS_MANAGE)) goto(resolve('/users'));
	});

	$effect(() => {
		api
			.request('users.users.show', { params: { id } })
			.safe()
			.then(([result, error]) => {
				if (error) {
					loadError = m.common_error_loading();
					return;
				}
				form = createUserForm({
					id,
					fullName: result.data.fullName,
					email: result.data.email,
					role: result.data.role
				});
			});
	});
</script>

{#if permissionsState.has(PERMISSION_SLUGS.USERS_MANAGE)}
	<div class="mx-auto flex max-w-md flex-col gap-6">
		<PageTitle title={m.users_edit_title()} back={resolve('/users')} backLabel={m.users_back()} />
		<Card>
			{#if loadError}
				<p class="text-sm text-destructive">{loadError}</p>
			{:else if form}
				<UserForm {form} />
			{:else}
				<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
			{/if}
		</Card>
	</div>
{/if}
