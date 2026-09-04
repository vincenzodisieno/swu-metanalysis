<script lang="ts">
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import SignupForm from '$lib/components/auth/SignupForm.svelte';
	import { createSignupForm } from '$lib/components/auth/signup-form.svelte';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';

	const form = createSignupForm();
</script>

<div class="mx-auto flex max-w-sm flex-col gap-6 pt-8">
	<div class="text-center">
		<PageTitle
			title={m.auth_signup_title()}
			subtitle={m.auth_signup_subtitle({ appName: m.app_name() })}
			class="justify-center"
		/>
	</div>

	<Card>
		<SignupForm {form} />

		<div class="pt-4 text-center">
			<a class="text-sm text-primary hover:underline" href={resolve('/login')}>
				{m.auth_back_to_login()}
			</a>
		</div>
	</Card>
</div>
