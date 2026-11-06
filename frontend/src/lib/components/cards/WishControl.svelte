<script lang="ts">
	import { untrack } from 'svelte';
	import Heart from '@lucide/svelte/icons/heart';
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { toastState } from '$lib/toast.svelte';
	import { errorOf } from '$lib/collection.svelte';

	/**
	 * How many copies of this card the reader wants in all - the same count the
	 * wishlist holds, so the list and the card can never disagree. Signed-in
	 * readers only; the page decides that.
	 */
	let { cardId }: { cardId: number } = $props();

	let wanted = $state<number | null>(null);
	let busy = $state(false);

	$effect(() => {
		const id = cardId;
		untrack(async () => {
			const [result, error] = await api
				.request('wishlist.wishlist.for_card', { params: { id: String(id) } })
				.safe();
			if (id === cardId) wanted = error ? 0 : result.data.quantity;
		});
	});

	async function set(quantity: number) {
		busy = true;
		const [, error] = await api
			.request('wishlist.wishlist.set', { body: { cardId, quantity } })
			.safe();
		busy = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		wanted = quantity;
	}
</script>

{#if wanted !== null}
	<div class="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
		<a
			href={resolve('/wishlist')}
			class="inline-flex items-center gap-1.5 text-sm hover:underline {wanted > 0
				? 'text-primary'
				: 'text-muted-foreground'}"
		>
			<Heart class="size-4" aria-hidden="true" />
			{wanted > 0 ? m.wish_card_wanted({ count: wanted }) : m.wish_card_none()}
		</a>
		<div class="flex items-center gap-1">
			<button
				type="button"
				class="flex size-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground disabled:opacity-40"
				aria-label={m.wish_card_less()}
				disabled={busy || wanted === 0}
				onclick={() => set(wanted! - 1)}
			>
				<Minus class="size-4" aria-hidden="true" />
			</button>
			<span class="min-w-5 text-center text-sm font-semibold tabular-nums">{wanted}</span>
			<button
				type="button"
				class="flex size-8 items-center justify-center rounded-md border border-primary/50 text-primary hover:bg-primary/10 disabled:opacity-40"
				aria-label={m.wish_card_more()}
				disabled={busy || wanted >= 99}
				onclick={() => set(wanted! + 1)}
			>
				<Plus class="size-4" aria-hidden="true" />
			</button>
		</div>
	</div>
{/if}
