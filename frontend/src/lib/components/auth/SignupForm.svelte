<script lang="ts">
	import MailCheck from '@lucide/svelte/icons/mail-check';
	import Input from '$lib/components/common/Input.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import { m } from '$lib/paraglide/messages';
	import type { createSignupForm } from './signup-form.svelte';

	let { form }: { form: ReturnType<typeof createSignupForm> } = $props();
</script>

{#if form.sent}
	<div class="flex flex-col items-center gap-3 py-2 text-center">
		<MailCheck class="size-8 text-success" aria-hidden="true" />
		<p class="max-w-full text-sm text-pretty wrap-break-word text-muted-foreground">
			{m.auth_signup_sent({ email: form.email })}
		</p>
	</div>
{:else}
	<form
		class="flex flex-col gap-4"
		onsubmit={(event) => {
			event.preventDefault();
			form.submit();
		}}
	>
		<Input
			label={m.auth_full_name()}
			autocomplete="name"
			bind:value={form.fullName}
			onblur={() => form.touch('fullName')}
		/>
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
			autocomplete="new-password"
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
			error={form.passwordConfirmationError()}
		/>

		{#if form.formError}
			<p class="text-sm text-destructive">{form.formError}</p>
		{/if}

		<Button type="submit" fullWidth disabled={form.submitting}>
			{form.submitting ? m.auth_signup_submitting() : m.auth_signup_submit()}
		</Button>
	</form>
{/if}
