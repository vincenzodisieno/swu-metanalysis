<script lang="ts">
	import Input from '$lib/components/common/Input.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { createUserForm } from './user-form.svelte';

	let { form }: { form: ReturnType<typeof createUserForm> } = $props();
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

	{#if form.formError}
		<p class="text-sm text-destructive">{form.formError}</p>
	{/if}

	<Button type="submit" disabled={form.submitting}>
		{form.submitting ? m.common_saving() : form.isEditing ? m.common_save() : m.common_create()}
	</Button>
</form>
