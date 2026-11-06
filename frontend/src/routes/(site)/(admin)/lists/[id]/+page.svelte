<script lang="ts">
	import { untrack } from 'svelte';
	import Link from '@lucide/svelte/icons/link';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { toastState } from '$lib/toast.svelte';
	import { errorOf } from '$lib/collection.svelte';
	import { copyText } from '$lib/deck-export';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Input from '$lib/components/common/Input.svelte';
	import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
	import DeckAnalysisView from '$lib/components/decks/DeckAnalysisView.svelte';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';

	type Detail = Registry['saved_decks.decks.show']['types']['response']['data'];

	let { data }: PageProps = $props();

	let deck = $state<Detail | null>(null);
	let missing = $state(false);
	let name = $state('');
	let source = $state('');
	let busy = $state(false);
	let confirming = $state(false);

	async function load() {
		const [result, error] = await api
			.request('saved_decks.decks.show', { params: { id: data.id }, query: { q: data.q } })
			.safe();
		if (error) {
			missing = true;
			return;
		}
		deck = result.data;
		name = result.data.name;
		source = result.data.source;
	}

	$effect(() => {
		void data.id;
		untrack(() => load());
	});

	const shareUrl = $derived(
		deck?.shareToken
			? new URL(
					resolve('/(site)/(public)/lists/shared/[token]', { token: deck.shareToken }),
					page.url.origin
				).href
			: null
	);

	async function save(body: { name?: string; source?: string }) {
		busy = true;
		const [, error] = await api
			.request('saved_decks.decks.update', { params: { id: data.id }, body })
			.safe();
		busy = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		toastState.success(m.lists_updated());
		await load();
	}

	async function share(shared: boolean) {
		busy = true;
		const [result, error] = await api
			.request('saved_decks.decks.share', { params: { id: data.id }, body: { shared } })
			.safe();
		busy = false;
		if (error || !deck) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		deck = { ...deck, shareToken: result.data.shareToken };
		if (shared && shareUrl && (await copyText(shareUrl))) toastState.success(m.lists_link_copied());
	}

	async function remove() {
		const [, error] = await api
			.request('saved_decks.decks.destroy', { params: { id: data.id } })
			.safe();
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		await goto(resolve('/lists'));
	}
</script>

<svelte:head><title>{deck?.name ?? m.lists_title()} · {m.app_name()}</title></svelte:head>

<div class="flex flex-col gap-5">
	<PageTitle
		title={deck?.name ?? m.lists_title()}
		back={resolve('/lists')}
		backLabel={m.lists_back()}
	/>

	{#if missing}
		<Card><p class="text-sm text-muted-foreground">{m.lists_missing()}</p></Card>
	{:else if !deck}
		<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
	{:else}
		<Card>
			<div class="flex flex-col gap-4">
				<div class="flex flex-col gap-2 sm:flex-row sm:items-end">
					<div class="w-full sm:max-w-sm">
						<Input label={m.import_name_label()} bind:value={name} maxlength={120} />
					</div>
					<Button
						size="sm"
						variant="outline"
						disabled={busy || !name.trim() || name === deck.name}
						onclick={() => save({ name })}
					>
						{m.lists_rename()}
					</Button>
				</div>

				<!-- Private until a link is made, and the link can be taken back: the
					 token changes every time it is turned on. -->
				<div class="flex flex-col gap-2">
					<span class="text-sm font-medium">{m.lists_share_title()}</span>
					{#if shareUrl}
						<div class="flex flex-wrap items-center gap-2">
							<code class="max-w-full truncate rounded bg-muted px-2 py-1 text-xs">{shareUrl}</code>
							<Button
								size="sm"
								variant="outline"
								onclick={async () =>
									(await copyText(shareUrl)) && toastState.success(m.lists_link_copied())}
							>
								<Link class="size-4" aria-hidden="true" />
								{m.lists_copy_link()}
							</Button>
							<Button size="sm" variant="ghost" disabled={busy} onclick={() => share(false)}>
								{m.lists_unshare()}
							</Button>
						</div>
					{:else}
						<div class="flex flex-wrap items-center gap-2">
							<span class="text-xs text-muted-foreground">{m.lists_private()}</span>
							<Button size="sm" variant="outline" disabled={busy} onclick={() => share(true)}>
								<Link class="size-4" aria-hidden="true" />
								{m.lists_share()}
							</Button>
						</div>
					{/if}
				</div>

				<details class="flex flex-col gap-2">
					<summary class="cursor-pointer text-sm font-medium">{m.lists_replace()}</summary>
					<div class="mt-2 flex flex-col gap-2">
						<textarea
							bind:value={source}
							rows="8"
							class="w-full rounded-md border border-border bg-background p-3 font-mono text-xs leading-relaxed"
						></textarea>
						<span class="text-xs text-muted-foreground">{m.lists_replace_hint()}</span>
						<div>
							<Button
								size="sm"
								disabled={busy || !source.trim() || source === deck.source}
								onclick={() => save({ source })}
							>
								{m.lists_replace_save()}
							</Button>
						</div>
					</div>
				</details>

				<div>
					<Button size="sm" variant="ghost" onclick={() => (confirming = true)}>
						<Trash class="size-4" aria-hidden="true" />
						{m.lists_delete()}
					</Button>
				</div>
			</div>
		</Card>

		<DeckAnalysisView analysis={deck.analysis} name={deck.name} />
	{/if}
</div>

<ConfirmDialog
	bind:open={confirming}
	title={m.lists_delete_title()}
	message={m.lists_delete_message()}
	confirmLabel={m.lists_delete()}
	destructive
	onConfirm={remove}
/>
