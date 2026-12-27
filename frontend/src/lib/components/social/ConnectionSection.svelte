<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import Button from '$lib/components/common/Button.svelte';
	import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
	import Input from '$lib/components/common/Input.svelte';

	/** A place the posts go out to by themselves, or how to connect it with a secret. */
	let {
		title,
		connected,
		missing,
		steps,
		secretLabel,
		refusal,
		disconnectTitle,
		disconnectText,
		onconnect,
		ondisconnect
	}: {
		title: string;
		connected: { name: string; note: string } | null;
		missing: string;
		steps: string[];
		secretLabel: string;
		refusal: string;
		disconnectTitle: string;
		disconnectText: string;
		/** Says whether the secret was taken. */
		onconnect: (secret: string) => Promise<boolean>;
		ondisconnect: () => void;
	} = $props();

	let secret = $state('');
	let busy = $state(false);
	let isRefused = $state(false);
	let disconnecting = $state(false);

	async function connect(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		isRefused = !(await onconnect(secret.trim()));
		busy = false;
		if (!isRefused) secret = '';
	}

	function disconnect() {
		disconnecting = false;
		ondisconnect();
	}
</script>

<section class="flex flex-col gap-1.5">
	<h2 class="flex min-h-9 items-center font-display text-lg font-semibold">{title}</h2>
	<div class="rounded-lg border border-border bg-card p-4">
		{#if connected}
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div>
					<p class="font-medium">{connected.name}</p>
					<p class="text-sm text-muted-foreground">{connected.note}</p>
				</div>
				<Button variant="outline" onclick={() => (disconnecting = true)}>
					{m.social_disconnect()}
				</Button>
			</div>
		{:else}
			<p class="max-w-[75ch]">{missing}</p>
			<ol class="mt-3 flex max-w-[75ch] list-decimal flex-col gap-1.5 pl-5 text-sm">
				{#each steps as step (step)}<li>{step}</li>{/each}
			</ol>
			<form class="mt-4 flex flex-wrap items-center gap-2" onsubmit={connect}>
				<div class="min-w-0 basis-full sm:max-w-md sm:flex-1 sm:basis-64">
					<Input
						type="password"
						autocomplete="off"
						aria-label={secretLabel}
						placeholder={secretLabel}
						bind:value={secret}
					/>
				</div>
				<Button type="submit" disabled={busy || secret.trim().length < 20}>
					{m.social_connect()}
				</Button>
			</form>
			{#if isRefused}<p class="mt-2 text-sm text-destructive" role="alert">{refusal}</p>{/if}
		{/if}
	</div>
</section>

<ConfirmDialog
	open={disconnecting}
	title={disconnectTitle}
	message={disconnectText}
	confirmLabel={m.social_disconnect()}
	onConfirm={disconnect}
	onCancel={() => (disconnecting = false)}
/>
