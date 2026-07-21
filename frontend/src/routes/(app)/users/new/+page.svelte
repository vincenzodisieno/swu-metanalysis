<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Card from '$lib/components/common/Card.svelte';
	import UserForm from '$lib/components/users/UserForm.svelte';
	import { createUserForm } from '$lib/components/users/user-form.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import { m } from '$lib/paraglide/messages';

	const form = createUserForm();

	$effect(() => {
		if (!permissionsState.has(PERMISSION_SLUGS.USERS_MANAGE)) goto(resolve('/users'));
	});
</script>

{#if permissionsState.has(PERMISSION_SLUGS.USERS_MANAGE)}
	<div class="mx-auto flex max-w-md flex-col gap-6">
		<h1 class="text-2xl font-bold tracking-tight">{m.users_new_title()}</h1>
		<Card>
			<UserForm {form} />
		</Card>
	</div>
{/if}
