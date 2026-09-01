<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import { createEmailVerification } from '$lib/components/auth/verify-email.svelte';
	import { m } from '$lib/paraglide/messages';

	const verification = createEmailVerification(page.params.token ?? '');
</script>

<div class="mx-auto flex max-w-sm flex-col gap-6 pt-8">
	<div class="text-center">
		<PageTitle title={m.auth_verify_title()} class="justify-center" />
	</div>

	<Card>
		{#if verification.state === 'checking'}
			<p class="py-2 text-center text-sm text-muted-foreground">{m.auth_link_checking()}</p>
		{:else}
			<p class="py-2 text-center text-sm text-destructive">{m.auth_link_invalid()}</p>
			<div class="pt-4 text-center">
				<a class="text-sm text-primary hover:underline" href={resolve('/login')}>
					{m.auth_back_to_login()}
				</a>
			</div>
		{/if}
	</Card>
</div>
