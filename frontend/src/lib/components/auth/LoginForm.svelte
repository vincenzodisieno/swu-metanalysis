<script lang="ts">
	import Input from '$lib/components/common/Input.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { createLoginForm } from './login-form.svelte';

	let { form }: { form: ReturnType<typeof createLoginForm> } = $props();
</script>

<form
	class="flex flex-col gap-4"
	onsubmit={(event) => {
		event.preventDefault();
		form.submit();
	}}
>
	<Input
		label={m.auth_email()}
		type="email"
		autocomplete="email"
		bind:value={form.email}
		onblur={() => form.touch('email')}
		error={form.emailError()}
	/>
	<Input
		label={m.auth_password()}
		type="password"
		autocomplete="current-password"
		bind:value={form.password}
		onblur={() => form.touch('password')}
		error={form.passwordError()}
	/>

	{#if form.formError}
		<p class="text-sm text-destructive">{form.formError}</p>
	{/if}

	<Button type="submit" fullWidth disabled={form.submitting}>
		{form.submitting ? m.auth_logging_in() : m.auth_log_in()}
	</Button>
</form>
