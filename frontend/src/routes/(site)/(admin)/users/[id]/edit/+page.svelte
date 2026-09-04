<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import Card from '$lib/components/common/Card.svelte';
	import UserForm from '$lib/components/users/UserForm.svelte';
	import { createUserForm } from '$lib/components/users/user-form.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import MailIcon from '@lucide/svelte/icons/mail';
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import { toastState } from '$lib/toast.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	const id = Number(page.params.id);

	let form = $state<ReturnType<typeof createUserForm> | null>(null);
	let loadError = $state<string | null>(null);
	let inviting = $state(false);

	async function resendInvite() {
		inviting = true;
		const [, error] = await api.request('users.users.invite', { params: { id } }).safe();
		inviting = false;
		if (error) toastState.error(m.common_error_generic());
		else toastState.success(m.toast_invite_sent());
	}

	$effect(() => {
		if (!permissionsState.has(PERMISSION_SLUGS.USERS_MANAGE)) goto(resolve('/users'));
	});

	$effect(() => {
		api
			.request('users.users.show', { params: { id } })
			.safe()
			.then(([result, error]) => {
				if (error) {
					loadError = m.common_error_loading();
					return;
				}
				form = createUserForm({
					id,
					fullName: result.data.fullName,
					email: result.data.email,
					role: result.data.role
				});
			});
	});
</script>

{#if permissionsState.has(PERMISSION_SLUGS.USERS_MANAGE)}
	<div class="mx-auto flex max-w-md flex-col gap-6">
		<PageTitle title={m.users_edit_title()} back={resolve('/users')} backLabel={m.users_back()} />
		<Card>
			{#if loadError}
				<p class="text-sm text-destructive">{loadError}</p>
			{:else if form}
				<UserForm {form} />
			{:else}
				<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
			{/if}
		</Card>

		{#if form}
			<!-- The recovery path when the first invitation never arrived: mail is
				 sent after the transaction commits, so a relay that was down at that
				 moment fails silently as far as this page is concerned. -->
			<Card>
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p class="text-sm text-muted-foreground">{m.users_invite_hint()}</p>
					<Button variant="outline" onclick={resendInvite} disabled={inviting}>
						{#snippet leadingIcon()}
							<MailIcon class="size-4" aria-hidden="true" />
						{/snippet}
						{inviting ? m.common_saving() : m.users_invite_resend()}
					</Button>
				</div>
			</Card>
		{/if}
	</div>
{/if}
