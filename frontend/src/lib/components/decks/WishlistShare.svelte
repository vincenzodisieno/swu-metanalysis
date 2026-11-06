<script lang="ts">
	import Link from '@lucide/svelte/icons/link';
	import { page } from '$app/state';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { toastState } from '$lib/toast.svelte';
	import { errorOf } from '$lib/collection.svelte';
	import { copyText } from '$lib/deck-export';
	import Button from '$lib/components/common/Button.svelte';

	let token = $state<string | null | undefined>(undefined);
	let busy = $state(false);

	$effect(() => {
		void api
			.request('wishlist.wishlist.share_state', {})
			.safe()
			.then(([result, error]) => (token = error ? null : result.data.token));
	});

	const url = $derived(
		token
			? new URL(resolve('/(site)/(public)/wishlist/shared/[token]', { token }), page.url.origin)
					.href
			: null
	);

	async function share(shared: boolean) {
		busy = true;
		const [result, error] = await api
			.request('wishlist.wishlist.share', { body: { shared } })
			.safe();
		busy = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		token = result.data.token;
		if (shared && url && (await copyText(url))) toastState.success(m.lists_link_copied());
	}
</script>

<!-- Private until a link is made, like a saved list: the token changes every
	 time it is turned on, so withdrawing it is final. -->
{#if token !== undefined}
	<div class="flex flex-col gap-2 border-t border-border pt-3">
		<span class="text-sm font-medium">{m.lists_share_title()}</span>
		{#if url}
			<div class="flex flex-wrap items-center gap-2">
				<code class="max-w-full truncate rounded bg-muted px-2 py-1 text-xs">{url}</code>
				<Button
					size="sm"
					variant="outline"
					onclick={async () => (await copyText(url)) && toastState.success(m.lists_link_copied())}
				>
					<Link class="size-4" aria-hidden="true" />
					{m.lists_copy_link()}
				</Button>
				<Button size="sm" variant="ghost" disabled={busy} onclick={() => share(false)}>
					{m.lists_unshare()}
				</Button>
			</div>
			<span class="text-xs text-muted-foreground">{m.wishlist_share_hint()}</span>
		{:else}
			<div class="flex flex-wrap items-center gap-2">
				<span class="text-xs text-muted-foreground">{m.wishlist_private()}</span>
				<Button size="sm" variant="outline" disabled={busy} onclick={() => share(true)}>
					<Link class="size-4" aria-hidden="true" />
					{m.lists_share()}
				</Button>
			</div>
		{/if}
	</div>
{/if}
