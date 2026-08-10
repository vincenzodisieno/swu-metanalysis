<script lang="ts">
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import Card from '$lib/components/common/Card.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

	let email = $state('');
	let touched = $state(false);
	let submitting = $state(false);
	let sent = $state(false);

	const emailError = $derived(
		touched && !EMAIL_PATTERN.test(email) ? m.auth_email_invalid() : undefined
	);

	async function submit() {
		touched = true;
		if (!EMAIL_PATTERN.test(email)) return;

		submitting = true;
		await api.request('auth.auth.forgot_password', { body: { email } }).safe();
		submitting = false;
		/*
		 * Confirmed whatever the answer, including a network failure.
		 *
		 * The endpoint deliberately cannot say whether the address has an account,
		 * and a form that showed an error for one address and a tick for another
		 * would hand back exactly the distinction the endpoint refuses to make.
		 */
		sent = true;
	}
</script>

<div class="mx-auto flex max-w-sm flex-col gap-6 pt-8">
	<div class="text-center">
		<PageTitle
			title={m.auth_forgot_title()}
			subtitle={m.auth_forgot_subtitle()}
			class="justify-center"
		/>
	</div>

	<Card>
		{#if sent}
			<p class="text-sm text-muted-foreground">{m.auth_forgot_sent()}</p>
		{:else}
			<form
				class="flex flex-col gap-4"
				onsubmit={(event) => {
					event.preventDefault();
					submit();
				}}
			>
				<Input
					label={m.auth_email()}
					type="email"
					autocomplete="email"
					bind:value={email}
					onblur={() => (touched = true)}
					error={emailError}
				/>
				<Button type="submit" fullWidth disabled={submitting}>
					{submitting ? m.common_saving() : m.auth_forgot_submit()}
				</Button>
			</form>
		{/if}

		<div class="pt-4 text-center">
			<a class="text-sm text-primary hover:underline" href={resolve('/login')}>
				{m.auth_back_to_login()}
			</a>
		</div>
	</Card>
</div>
