<script lang="ts">
	import Card from '$lib/components/common/Card.svelte';
	import LoginForm from '$lib/components/auth/LoginForm.svelte';
	import { createLoginForm } from '$lib/components/auth/login-form.svelte';
	import { m } from '$lib/paraglide/messages';

	const form = createLoginForm();
</script>

<div class="mx-auto flex max-w-sm flex-col gap-6 pt-8">
	<div class="flex flex-col gap-1 text-center">
		<h1 class="text-2xl font-bold tracking-tight">{m.auth_login_title()}</h1>
		<p class="text-sm text-muted-foreground">{m.auth_login_subtitle({ appName: m.app_name() })}</p>
	</div>

	<Card>
		<LoginForm {form} />
	</Card>
</div>
