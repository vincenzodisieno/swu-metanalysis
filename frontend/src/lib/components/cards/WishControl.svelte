<script lang="ts">
	import { untrack } from 'svelte';
	import Heart from '@lucide/svelte/icons/heart';
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { resolve } from '$lib/paths';
	import { toastState } from '$lib/toast.svelte';
	import { errorOf, printingLabel, type PrintingOption } from '$lib/collection.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import { ownedState } from '$lib/owned.svelte';
	import type { Registry } from '$api-registry/schema';

	type Wishes = Registry['wishlist.wishlist.for_card']['types']['response']['data'];

	/**
	 * The wishes for this card: one for the card in any version, and one per
	 * printing the reader wants specifically. Each is "how many in all", the
	 * count the wishlist holds, so the list and the card cannot disagree.
	 */
	let {
		cardId,
		cardType,
		printings
	}: { cardId: number; cardType: string | null; printings: PrintingOption[] } = $props();

	let wishes = $state<Wishes | null>(null);
	let busy = $state(false);
	let picked = $state<PrintingOption[]>([]);

	/** What a deck runs: the count "complete" means. */
	const playset = $derived(cardType === 'Leader' || cardType === 'Base' ? 1 : 3);

	async function load() {
		const id = cardId;
		const [result, error] = await api
			.request('wishlist.wishlist.for_card', { params: { id: String(id) } })
			.safe();
		if (id === cardId) wishes = error ? { owned: 0, any: 0, printings: [] } : result.data;
	}

	$effect(() => {
		void cardId;
		picked = [];
		untrack(() => load());
	});

	async function set(quantity: number, cardVariantId: number | null) {
		busy = true;
		const [, error] = await api
			.request('wishlist.wishlist.set', { body: { cardId, cardVariantId, quantity } })
			.safe();
		busy = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		await load();
	}

	/*
	 * The stepper counts the copies still to look for, which is what the reader
	 * thinks in - with two in the binder, the first + is "I want a third". The
	 * wish stores the total, so a copy that arrives answers it on its own.
	 */
	const missingOf = (wanted: number, owned: number) => Math.max(0, wanted - owned);

	const printingWishes = $derived(
		(wishes?.printings ?? []).map((wish) => ({
			...wish,
			printing: printings.find((entry) => entry.id === wish.cardVariantId) ?? null
		}))
	);

	async function searchPrintings(search: string): Promise<PrintingOption[]> {
		const words = search.trim().toLowerCase();
		return printings.filter((entry) => printingLabel(entry).toLowerCase().includes(words));
	}
</script>

{#snippet stepper(wanted: number, owned: number, variant: number | null, label: string)}
	{@const missing = missingOf(wanted, owned)}
	<div class="flex items-center gap-1">
		<button
			type="button"
			class="flex size-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground disabled:opacity-40"
			aria-label={m.wish_card_less_for({ printing: label })}
			disabled={busy || wanted === 0}
			onclick={() => set(missing <= 1 ? 0 : owned + missing - 1, variant)}
		>
			<Minus class="size-4" aria-hidden="true" />
		</button>
		<span class="min-w-5 text-center text-sm font-semibold tabular-nums">{missing}</span>
		<button
			type="button"
			class="flex size-8 items-center justify-center rounded-md border border-primary/50 text-primary hover:bg-primary/10 disabled:opacity-40"
			aria-label={m.wish_card_more_for({ printing: label })}
			disabled={busy || owned + missing >= 99}
			onclick={() => set(owned + missing + 1, variant)}
		>
			<Plus class="size-4" aria-hidden="true" />
		</button>
	</div>
{/snippet}

{#snippet status(wanted: number, owned: number)}
	<span class="text-xs text-muted-foreground tabular-nums">
		{#if wanted === 0}
			{m.wish_card_owned({ owned })}
		{:else if owned >= wanted}
			{m.wish_card_done({ owned, wanted })}
		{:else}
			{m.wish_card_short({ owned, wanted, missing: wanted - owned })}
		{/if}
	</span>
{/snippet}

{#if wishes}
	<section class="flex flex-col gap-3 border-t border-border pt-3">
		<a
			href={resolve('/wishlist')}
			class="inline-flex w-fit items-center gap-1.5 text-sm font-medium hover:underline"
		>
			<Heart class="size-4 text-primary" aria-hidden="true" />
			{m.wish_card_title()}
		</a>

		<!-- The card in any version: what a player wants, three of it whatever the
			 finish. -->
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div class="flex min-w-0 flex-col">
				<span class="text-sm">{m.wish_card_any()}</span>
				{@render status(wishes.any, wishes.owned)}
			</div>
			<div class="flex items-center gap-2">
				{#if wishes.any < playset && wishes.owned < playset}
					<button
						type="button"
						class="text-xs text-primary hover:underline disabled:opacity-40"
						disabled={busy}
						onclick={() => set(playset, null)}
					>
						{m.wish_card_complete({ count: playset })}
					</button>
				{/if}
				{@render stepper(wishes.any, wishes.owned, null, m.wish_card_any())}
			</div>
		</div>

		<!-- One printing in particular: what a collector wants, and what a plain
			 copy does not count towards. -->
		{#each printingWishes as wish (wish.cardVariantId)}
			{@const label = wish.printing ? printingLabel(wish.printing) : String(wish.cardVariantId)}
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex min-w-0 flex-col">
					<span class="truncate text-sm">{label}</span>
					{@render status(wish.quantity, wish.owned)}
				</div>
				{@render stepper(wish.quantity, wish.owned, wish.cardVariantId, label)}
			</div>
		{/each}

		{#if printings.length > 1}
			<div class="w-full max-w-sm">
				<Autocomplete
					label={m.wish_card_printing()}
					placeholder={m.wish_card_printing_hint()}
					single
					bind:selected={picked}
					fetcher={searchPrintings}
					getId={(entry: PrintingOption) => entry.id}
					getLabel={printingLabel}
					onchange={(selected: PrintingOption[]) => {
						const entry = selected[0];
						if (!entry || printingWishes.some((wish) => wish.cardVariantId === entry.id)) return;
						// One more than is owned of that printing, for the reason missingOf() gives.
						void set(ownedState.ofVariant(entry.id) + 1, entry.id).then(() => (picked = []));
					}}
				/>
			</div>
		{/if}
	</section>
{/if}
