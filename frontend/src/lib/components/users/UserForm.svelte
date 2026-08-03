<script lang="ts">
	import Input from '$lib/components/common/Input.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import type { createUserForm } from './user-form.svelte';

	type Option = { id: number; name: string };

	let { form }: { form: ReturnType<typeof createUserForm> } = $props();

	let selected = $state<Option[]>(form.role ? [form.role] : []);

	$effect(() => {
		form.role = selected[0] ?? null;
	});

	async function fetchRoles(search: string) {
		const [result, error] = await api
			.request('roles.roles.index', { query: { search, perPage: 20 } })
			.safe();
		if (error) return [];
		return result.data.map((role) => ({ id: role.id, name: role.name }));
	}
</script>

<form
	class="flex flex-col gap-4"
	onsubmit={(event) => {
		event.preventDefault();
		form.submit();
	}}
>
	<Input
		label={m.users_full_name()}
		bind:value={form.fullName}
		onblur={() => form.touch('fullName')}
		error={form.fullNameError()}
	/>
	<Input
		label={m.users_email()}
		type="email"
		autocomplete="email"
		bind:value={form.email}
		onblur={() => form.touch('email')}
		error={form.emailError()}
	/>
	<Input
		label={m.users_password()}
		type="password"
		autocomplete="new-password"
		hint={form.isEditing ? m.users_password_hint_edit() : m.users_password_hint_create()}
		bind:value={form.password}
		onblur={() => form.touch('password')}
		error={form.passwordError()}
	/>
	<Autocomplete
		single
		label={m.users_role()}
		hint={m.users_role_hint()}
		placeholder={m.users_role_placeholder()}
		bind:selected
		fetcher={fetchRoles}
		getId={(role) => role.id}
		getLabel={(role) => role.name}
	/>

	{#if form.formError}
		<p class="text-sm text-destructive">{form.formError}</p>
	{/if}

	<Button type="submit" disabled={form.submitting}>
		{form.submitting ? m.common_saving() : form.isEditing ? m.common_save() : m.common_create()}
	</Button>
</form>
