<script lang="ts">
	import Input from '$lib/components/common/Input.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { createRoleForm } from './role-form.svelte';

	let { form }: { form: ReturnType<typeof createRoleForm> } = $props();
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

	{#if form.formError}
		<p class="text-sm text-destructive">{form.formError}</p>
	{/if}

	<Button type="submit" disabled={form.submitting}>
		{form.submitting ? m.common_saving() : form.isEditing ? m.common_save() : m.common_create()}
	</Button>
</form>
