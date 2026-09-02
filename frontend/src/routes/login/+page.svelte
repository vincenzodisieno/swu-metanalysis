<script lang="ts">
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import LoginForm from '$lib/components/auth/LoginForm.svelte';
	import { createLoginForm } from '$lib/components/auth/login-form.svelte';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { api } from '$lib/services/client';
	import { authState } from '$lib/auth.svelte';
	import Button from '$lib/components/common/Button.svelte';

	let entering = $state(false);

	/** No credential and no account; what a guest may do is decided by the API. */
	async function enterAsGuest() {
		entering = true;
		const [result, error] = await api.request('auth.auth.guest', {}).safe();
		entering = false;
		if (error) return;

		authState.setSession({ ...result.data.user, permissions: result.data.permissions });
		await goto(resolve('/meta'));
	}

	const form = createLoginForm();
</script>

<div class="mx-auto flex max-w-sm flex-col gap-6 pt-8">
	<div class="text-center">
		<PageTitle
			title={m.auth_login_title()}
			subtitle={m.auth_login_subtitle({ appName: m.app_name() })}
			class="justify-center"
		/>
	</div>

	<Card>
		<LoginForm {form} />

		<div class="flex flex-col gap-2 pt-4 text-center">
			<a class="text-sm text-primary hover:underline" href={resolve('/forgot-password')}>
				{m.auth_forgot_link()}
			</a>
			<p class="text-sm text-muted-foreground">
				{m.auth_signup_prompt()}
				<a class="text-primary hover:underline" href={resolve('/signup')}>
					{m.auth_signup_link()}
				</a>
			</p>
		</div>

		<!-- Below the two real ways in, and quieter than both: looking around is
			 the third-best outcome after signing in and signing up. -->
		<div class="mt-4 border-t border-border pt-4">
			<Button variant="outline" fullWidth onclick={enterAsGuest} disabled={entering}>
				{m.auth_guest_enter()}
			</Button>
			<p class="mt-2 text-center text-xs text-muted-foreground">{m.auth_guest_hint()}</p>
		</div>
	</Card>
</div>
