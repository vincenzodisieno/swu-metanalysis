<script lang="ts">
	import { untrack } from 'svelte';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { getLocale } from '$lib/paraglide/runtime';
	import { formatDate } from '$lib/utils';
	import { PRICE_SOURCE_LABELS } from '$shared/prices';
	import Button from '$lib/components/common/Button.svelte';
	import TrendChart from '$lib/components/common/TrendChart.svelte';
	import SignInPrompt from '$lib/components/auth/SignInPrompt.svelte';
	import { authState } from '$lib/auth.svelte';
	import { errorOf, printingsOf, type PrintingOption } from '$lib/collection.svelte';
	import { ownedClass, ownedState } from '$lib/owned.svelte';
	import { toastState } from '$lib/toast.svelte';
	import type { Registry } from '$api-registry/schema';

	type CardPrices = Registry['cards.cards.prices']['types']['response']['data'];

	interface Props {
		/** The version on show: a card id plus which of its printings was opened. */
		card: { id: number; variantType: string | null; printingUid: string | null } | null;
		/**
		 * The art of the finish the reader picked, for whoever is drawing the
		 * picture. Bound rather than rendered here because the picture belongs to
		 * the layout around this block - a column on the card's page, the left half
		 * of the catalog's overlay - while which art it shows belongs to the strip.
		 */
		art?: { front: string | null; back: string | null };
		/** Bumped after a count changes, for a holdings panel that has to reload. */
		owned?: number;
	}

	let {
		card,
		art = $bindable({ front: null, back: null }),
		owned = $bindable(0)
	}: Props = $props();

	/**
	 * The open card's price and its history, fetched when it opens.
	 *
	 * Not carried by the grid: the list already ships sixty cards a page and the
	 * history is a row per day per card, which nobody reads until they open one.
	 */
	let prices = $state<CardPrices | null>(null);
	// Keyed by the version rather than by the card: opening the prestige row of a
	// card already on screen is a different request for the same id.
	let pricesFor = $state<string | null>(null);

	/**
	 * Which finish of this version the reader is looking at.
	 *
	 * A version is one entry and several products - the plain printing, its foil,
	 * the hyperspace art and that art's foil - and they are not versions of one
	 * price: a hyperspace foil routinely runs many times its plain twin. So each
	 * is quoted on its own line and the chart follows whichever is chosen, rather
	 * than averaging them into a figure that describes no copy anyone can buy.
	 */
	let printing = $state<string | null>(null);

	$effect(() => {
		const open = card;
		if (!open) return;

		untrack(async () => {
			prices = null;
			printing = null;
			pricesFor = open.printingUid;
			const [result, error] = await api
				.request('cards.cards.prices', {
					params: { id: String(open.id) },
					// The version that was opened, so what comes back is its finishes
					// rather than every printing the card ever had.
					query: { printing: open.variantType ?? undefined }
				})
				.safe();
			// Discarded if the reader has already moved to another card.
			if (!error && pricesFor === open.printingUid) prices = result.data;
		});
	});

	const printings = $derived(prices?.variants ?? []);
	const shown = $derived(
		printings.find((entry) => entry.variant === printing) ?? printings[0] ?? null
	);

	$effect(() => {
		const front = shown?.frontArt ?? null;
		const back = shown?.backArt ?? null;
		// Only when it actually moves: the reader's own choice of finish is the
		// only thing that should redraw the picture beside this strip.
		if (front !== art.front || back !== art.back) art = { front, back };
	});

	// Only for somebody who has a collection to compare against: for everyone else
	// this is a request that can only answer 401, in front of a catalog that is
	// otherwise open.
	$effect(() => {
		if (authState.isAuthenticated) ownedState.load();
	});

	/*
	 * The same printings, by row id rather than by the shop's word for a finish.
	 *
	 * The strip above is priced, and prices are filed under the finish a shop
	 * sells - which is not what a collection counts. Owning something means owning
	 * one `card_variants` row, so the two lists are matched on the publisher's own
	 * label to turn the one the reader clicked into an id.
	 */
	let ownable = $state<PrintingOption[]>([]);
	let owning = $state(false);

	const ownablePrinting = $derived(
		shown ? (ownable.find((row) => row.variantType === shown.variant) ?? null) : null
	);

	$effect(() => {
		const open = card;
		if (!open) {
			ownable = [];
			return;
		}
		printingsOf(open.id).then((rows) => (ownable = rows));
	});

	/**
	 * Sets how many of this printing you have, from the picture of it.
	 *
	 * Two buttons rather than a form: the question asked while looking at a card
	 * is "have I got this, and how many", and the answer moves by one. The
	 * language is the one the site is being read in, which is the language of the
	 * copies somebody reading in Italian is most likely holding; a different
	 * language is a row of its own and is set from the collection page.
	 *
	 * The count is sent outright rather than as a difference: two taps racing each
	 * other would otherwise both add one to the number each of them read. The
	 * badge is updated from what was asked for rather than by re-reading it, so it
	 * moves under the finger.
	 */
	async function setOwned(next: number) {
		const target = ownablePrinting;
		if (!target || !card || next < 0) return;

		owning = true;
		const [, error] = await api
			.request('collection.collection.set_printing', {
				params: { id: String(target.id) },
				body: { locale: getLocale(), quantity: next }
			})
			.safe();
		owning = false;

		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}

		ownedState.set(card.id, target.id, target.variantType, next);
		owned += 1;
	}

	/*
	 * The publisher's own names for its printings, so nothing has to be translated
	 * into a vocabulary of ours. Only the plain one reads badly as "Standard"
	 * beside a price, and gets a word instead.
	 */
	const printingLabel = (variant: string) =>
		variant === 'Standard' ? m.catalog_printing_normal() : variant;

	/**
	 * The figure to lead with: today's price, or the last one recorded.
	 *
	 * The two can exist apart. A price import covers the sets it was asked for,
	 * while the history reaches back over whatever the archive held - so a card can
	 * have a month of readings and no current row, and gating the whole block on
	 * the current one hid the history along with it.
	 */
	const headlinePrice = $derived.by(() => {
		if (!shown) return null;
		if (shown.amount !== null) return { amount: shown.amount, day: shown.day };

		for (let index = shown.prices.length - 1; index >= 0; index -= 1) {
			const amount = shown.prices[index];
			if (amount !== null) return { amount, day: shown.days[index] };
		}
		return null;
	});

	const priceCurrency = $derived(shown?.currency ?? 'USD');
	const priceFormat = $derived.by(() => {
		const format = new Intl.NumberFormat(undefined, {
			style: 'currency',
			currency: priceCurrency
		});
		return (value: number) => format.format(value);
	});

	const money = (price: { amount: number; currency: string }) =>
		new Intl.NumberFormat(undefined, { style: 'currency', currency: price.currency }).format(
			price.amount
		);
</script>

{#if printings.length > 0}
	<div class="flex flex-col gap-3">
		<!-- One row per finish, each its own price: see `printing`. The strip
			 scrolls rather than wrapping so a version with four of them does not push
			 the page wider than a phone. Picking one redraws the picture rather than
			 adding a second. -->
		{#if printings.length > 1}
			<div class="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
				{#each printings as entry (entry.variant)}
					<button
						type="button"
						class="flex shrink-0 flex-col items-start gap-0.5 rounded-md border px-2.5 py-1.5 text-left transition-colors {entry.variant ===
						shown?.variant
							? 'border-primary bg-primary/10'
							: 'border-border hover:bg-muted'}"
						onclick={() => (printing = entry.variant)}
					>
						<span class="text-[0.7rem] text-muted-foreground">
							{printingLabel(entry.variant)}
						</span>
						<span class="text-sm font-semibold tabular-nums">
							{entry.amount === null
								? m.catalog_printing_unpriced()
								: money({ amount: entry.amount, currency: entry.currency })}
						</span>
					</button>
				{/each}
			</div>
		{/if}

		{#if ownablePrinting && !authState.isAuthenticated}
			<!-- The control that would have been here needs somebody to count for, so
				 it is replaced by the ask rather than shown disabled: a reader can see
				 what an account is for at the moment it starts to be worth one. -->
			<SignInPrompt message={m.collection_needs_account()} />
		{:else if ownablePrinting}
			{@const held = ownedState.ofVariant(ownablePrinting.id)}
			<div class="flex flex-wrap items-center gap-2">
				<span class="text-xs text-muted-foreground">
					{m.catalog_owned_of_printing({ printing: ownablePrinting.variantType })}
				</span>
				<span
					class="min-w-6 rounded-full border px-2 text-center text-xs font-semibold tabular-nums {ownedClass(
						held
					)}"
				>
					{held}
				</span>
				<Button
					variant="outline"
					size="sm"
					disabled={owning || held === 0}
					onclick={() => setOwned(held - 1)}
				>
					-1
				</Button>
				<Button variant="outline" size="sm" disabled={owning} onclick={() => setOwned(held + 1)}>
					+1
				</Button>
			</div>
		{/if}

		{#if headlinePrice}
			<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
				<span class="text-xl font-semibold tabular-nums">
					{money({ amount: headlinePrice.amount, currency: priceCurrency })}
				</span>
				<span class="text-xs text-muted-foreground">
					{printingLabel(shown?.variant ?? 'Standard')} ·
					{m.card_meta_price_source({
						source:
							PRICE_SOURCE_LABELS[
								(shown?.source ?? 'tcgplayer') as keyof typeof PRICE_SOURCE_LABELS
							] ?? 'TCGplayer',
						date: formatDate(headlinePrice.day)
					})}
					{#if priceCurrency === 'EUR'}
						· {m.price_converted()}
					{/if}
				</span>
			</div>
		{/if}

		{#if shown && shown.days.length > 1}
			<TrendChart
				values={shown.prices}
				labels={shown.days}
				format={priceFormat}
				caption={m.card_meta_price_axis()}
			/>
		{:else}
			<p class="text-xs text-muted-foreground">{m.card_meta_price_history_empty()}</p>
		{/if}
	</div>
{/if}
