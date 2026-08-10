<script lang="ts">
	import { untrack } from 'svelte';
	import Input from '$lib/components/common/Input.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { createSetPasswordForm } from './set-password-form.svelte';

	let { form }: { form: ReturnType<typeof createSetPasswordForm> } = $props();

	// Untracked: check() writes the same state the effect would otherwise be
	// re-run by, which is a loop rather than a second check.
	$effect(() => {
		untrack(() => form.check());
	});
</script>

{#if form.checking}
	<p class="text-sm text-muted-foreground">{m.auth_link_checking()}</p>
{:else if !form.valid}
	<p class="text-sm text-destructive">{m.auth_link_invalid()}</p>
{:else}
	<form
		class="flex flex-col gap-4"
		onsubmit={(event) => {
			event.preventDefault();
			form.submit();
		}}
	>
		{#if form.email}
			<!-- Readonly rather than absent: the recipient has to be able to see
				 which account the link belongs to before setting a password on it. -->
			<Input label={m.auth_email()} type="email" value={form.email} readonly />
		{/if}
		<Input
			label={m.auth_password_new()}
			type="password"
			autocomplete="new-password"
			hint={m.auth_password_length({ min: 8, max: 32 })}
			bind:value={form.password}
			onblur={() => form.touch('password')}
			error={form.passwordError()}
		/>
		<Input
			label={m.auth_password_confirm()}
			type="password"
			autocomplete="new-password"
			bind:value={form.passwordConfirmation}
			onblur={() => form.touch('passwordConfirmation')}
			error={form.confirmationError()}
		/>

		{#if form.formError}
			<p class="text-sm text-destructive">{form.formError}</p>
		{/if}

		<Button type="submit" fullWidth disabled={form.submitting}>
			{form.submitting ? m.common_saving() : m.auth_set_password_submit()}
		</Button>
	</form>
{/if}
