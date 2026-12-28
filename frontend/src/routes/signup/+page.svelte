<script lang="ts">
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import AccountBenefits from '$lib/components/auth/AccountBenefits.svelte';
	import SignupForm from '$lib/components/auth/SignupForm.svelte';
	import { createSignupForm } from '$lib/components/auth/signup-form.svelte';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';

	const form = createSignupForm();
</script>

<div class="mx-auto flex max-w-sm flex-col gap-6 pt-8">
	<PageTitle title={m.auth_signup_title()} />

	<AccountBenefits />

	<Card>
		<SignupForm {form} />
		<a
			class="inline-flex min-h-8 w-fit items-center text-sm text-muted-foreground hover:underline"
			href={resolve('/privacy')}
		>
			{m.signup_privacy()}
		</a>

		<div class="pt-4 text-center">
			<a class="text-sm text-primary hover:underline" href={resolve('/login')}>
				{m.auth_back_to_login()}
			</a>
		</div>
	</Card>
</div>
