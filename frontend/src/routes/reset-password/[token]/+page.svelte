<script lang="ts">
	import { page } from '$app/state';
	import Card from '$lib/components/common/Card.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import SetPasswordForm from '$lib/components/auth/SetPasswordForm.svelte';
	import { createSetPasswordForm } from '$lib/components/auth/set-password-form.svelte';
	import { m } from '$lib/paraglide/messages';

	const form = createSetPasswordForm(page.params.token ?? '');
</script>

<div class="mx-auto flex max-w-sm flex-col gap-6 pt-8">
	<div class="text-center">
		<PageTitle
			title={m.auth_reset_title()}
			subtitle={m.auth_reset_subtitle()}
			class="justify-center"
		/>
	</div>

	<Card>
		<SetPasswordForm {form} />
	</Card>
</div>
