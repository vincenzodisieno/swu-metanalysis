<script lang="ts">
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import LoginForm from '$lib/components/auth/LoginForm.svelte';
	import { createLoginForm } from '$lib/components/auth/login-form.svelte';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { page } from '$app/state';

	/*
	 * Where to land afterwards. A guard that turned somebody away puts the page
	 * they wanted in `redirect`, and sending them back to it is the difference
	 * between a guard and a dead end. Only a path of our own is accepted - never
	 * an absolute URL, and never `//host`, which a browser reads as one - so the
	 * parameter cannot be used to bounce somebody off the site.
	 *
	 * Read once, at setup: the form holds the half-typed password, and rebuilding
	 * it because something else on the page changed would clear the field under
	 * the reader's hands.
	 */
	const asked = page.url.searchParams.get('redirect');
	const next = asked && asked.startsWith('/') && !asked.startsWith('//') ? asked : null;

	const form = createLoginForm(next);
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
