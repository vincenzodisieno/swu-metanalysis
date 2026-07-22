<script lang="ts">
	import Input from '$lib/components/common/Input.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import type { createRoleForm } from './role-form.svelte';

	let { form }: { form: ReturnType<typeof createRoleForm> } = $props();

	async function fetchPermissions(search: string) {
		const [result, error] = await api
			.request('permissions.permissions.index', { query: { search, perPage: 20 } })
			.safe();
		if (error) return [];
		return result.data.map((permission) => ({ id: permission.id, name: permission.name }));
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
		label={m.roles_name()}
		bind:value={form.name}
		onblur={() => form.touch('name')}
		error={form.nameError()}
	/>
	<Input
		label={m.roles_slug()}
		hint={m.roles_slug_hint()}
		bind:value={form.slug}
		onblur={() => form.touch('slug')}
		error={form.slugError()}
	/>
	<Autocomplete
		label={m.roles_permissions()}
		hint={m.roles_permissions_hint()}
		placeholder={m.roles_permissions_placeholder()}
		bind:selected={form.permissions}
		fetcher={fetchPermissions}
		getId={(permission) => permission.id}
		getLabel={(permission) => permission.name}
	/>

	{#if form.formError}
		<p class="text-sm text-destructive">{form.formError}</p>
	{/if}

	<Button type="submit" disabled={form.submitting}>
		{form.submitting ? m.common_saving() : form.isEditing ? m.common_save() : m.common_create()}
	</Button>
</form>
