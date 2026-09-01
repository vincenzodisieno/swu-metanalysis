<script lang="ts">
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import LoginForm from '$lib/components/auth/LoginForm.svelte';
	import { createLoginForm } from '$lib/components/auth/login-form.svelte';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$app/paths';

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
	</Card>
</div>
