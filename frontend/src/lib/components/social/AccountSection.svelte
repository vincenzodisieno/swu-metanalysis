<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { api } from '$lib/services/client';
	import { toastState } from '$lib/toast.svelte';
	import { formatDate } from '$lib/utils';
	import Button from '$lib/components/common/Button.svelte';
	import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import type { SocialPage } from '$lib/social';

	/** The Instagram account the posts go to, or how to connect one. */
	let {
		account,
		onchange
	}: { account: SocialPage['account']; onchange: (page: SocialPage) => void } = $props();

	let token = $state('');
	let busy = $state(false);
	let refused = $state<string | null>(null);
	let disconnecting = $state(false);

	const STEPS = [
		m.social_step_account,
		m.social_step_app,
		m.social_step_token,
		m.social_step_paste
	];

	async function connect(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		const [result, error] = await api
			.request('social.social.connect', { body: { token: token.trim() } })
			.safe();
		busy = false;
		refused = error ? m.social_token_refused() : null;
		if (error) return;
		token = '';
		onchange(result.data);
	}

	async function disconnect() {
		disconnecting = false;
		const [result, error] = await api.request('social.social.disconnect', {}).safe();
		if (error) toastState.error(m.common_error_generic());
		else onchange(result.data);
	}
</script>

<section class="flex flex-col gap-1.5">
	<h2 class="flex min-h-9 items-center font-display text-lg font-semibold">
		{m.social_account_title()}
	</h2>
	<div class="rounded-lg border border-border bg-card p-4">
		{#if account}
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div>
					<p class="font-medium">@{account.username}</p>
					<p class="text-sm text-muted-foreground">
						{m.social_account_until({ date: formatDate(account.expiresAt) })}
					</p>
				</div>
				<Button variant="outline" onclick={() => (disconnecting = true)}>
					{m.social_disconnect()}
				</Button>
			</div>
		{:else}
			<p class="max-w-[75ch]">{m.social_account_none()}</p>
			<ol class="mt-3 flex max-w-[75ch] list-decimal flex-col gap-1.5 pl-5 text-sm">
				{#each STEPS as step (step)}<li>{step()}</li>{/each}
			</ol>
			<form class="mt-4 flex flex-wrap items-center gap-2" onsubmit={connect}>
				<div class="min-w-0 basis-full sm:max-w-md sm:flex-1 sm:basis-64">
					<Input
						type="password"
						autocomplete="off"
						aria-label={m.social_token()}
						placeholder={m.social_token()}
						bind:value={token}
					/>
				</div>
				<Button type="submit" disabled={busy || token.trim().length < 20}>
					{m.social_connect()}
				</Button>
			</form>
			{#if refused}<p class="mt-2 text-sm text-destructive" role="alert">{refused}</p>{/if}
		{/if}
	</div>
</section>

<ConfirmDialog
	open={disconnecting}
	title={m.social_disconnect_title()}
	message={m.social_disconnect_text()}
	confirmLabel={m.social_disconnect()}
	onConfirm={disconnect}
	onCancel={() => (disconnecting = false)}
/>
