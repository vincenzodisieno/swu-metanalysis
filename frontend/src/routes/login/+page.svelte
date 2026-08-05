<script lang="ts">
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import LoginForm from '$lib/components/auth/LoginForm.svelte';
	import { createLoginForm } from '$lib/components/auth/login-form.svelte';
	import { m } from '$lib/paraglide/messages';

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
	</Card>
</div>
