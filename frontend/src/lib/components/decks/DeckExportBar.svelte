<script lang="ts">
	import Copy from '@lucide/svelte/icons/copy';
	import Download from '@lucide/svelte/icons/download';
	import FileText from '@lucide/svelte/icons/file-text';
	import { m } from '$lib/paraglide/messages';
	import { toastState } from '$lib/toast.svelte';
	import { copyText, deckText, downloadJson, fileSlug, type ExportDeck } from '$lib/deck-export';
	import Button from '$lib/components/common/Button.svelte';
	import KarabastButton from '$lib/components/decks/KarabastButton.svelte';

	/**
	 * `swudb` is the JSON as the backend built it, or null for a list that is
	 * not a deck - a wishlist has no leader to name - which then offers the text
	 * alone. `deck` is the same list by name.
	 */
	let { swudb, deck, name }: { swudb: unknown | null; deck: ExportDeck; name: string } = $props();

	async function copy(text: string) {
		if (await copyText(text)) toastState.success(m.deck_export_copied());
		else toastState.error(m.deck_export_copy_failed());
	}
</script>

<div class="flex flex-wrap items-center gap-2">
	{#if swudb}
		<Button size="sm" onclick={() => copy(JSON.stringify(swudb, null, 2))}>
			<Copy class="size-4" aria-hidden="true" />
			{m.deck_export_copy_json()}
		</Button>
	{/if}
	<Button size="sm" variant={swudb ? 'outline' : 'primary'} onclick={() => copy(deckText(deck))}>
		<FileText class="size-4" aria-hidden="true" />
		{m.deck_export_copy_text()}
	</Button>
	{#if swudb}
		<Button
			size="sm"
			variant="outline"
			onclick={() => downloadJson(`${fileSlug(name)}.json`, swudb)}
		>
			<Download class="size-4" aria-hidden="true" />
			{m.deck_export_download()}
		</Button>
		<KarabastButton payload={JSON.stringify(swudb)} />
	{/if}
</div>
