<script lang="ts">
	import { untrack } from 'svelte';
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import { PRICE_SOURCE_LABELS } from '$shared/prices';
	import Button from '$lib/components/common/Button.svelte';
	import TrendChart from '$lib/components/common/TrendChart.svelte';
	import SignInPrompt from '$lib/components/auth/SignInPrompt.svelte';
	import { authState } from '$lib/auth.svelte';
	import { CARD_LOCALES, errorOf, LOCALE_LABELS } from '$lib/collection.svelte';
	import { collectionLocaleState } from '$lib/collection-locale.svelte';
	import { ownedClass, ownedState } from '$lib/owned.svelte';
	import { toastState } from '$lib/toast.svelte';
	import type { Registry } from '$api-registry/schema';

	type CardPrices = Registry['cards.cards.prices']['types']['response']['data'];
	type Printing = CardPrices['variants'][number];

	interface Props {
		/** The card, and which of its versions is on show; see PRINTING_FAMILIES. */
		card: { id: number; version: string } | null;
		/**
		 * The art of the finish the reader picked, for whoever is drawing the
		 * picture. Bound rather than rendered here because the picture belongs to
		 * the layout around this block, while which art it shows belongs to the list.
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
	 * The open version's prices and their history, fetched when it opens.
	 *
	 * Not carried by the grid: the list already ships sixty cards a page and the
	 * history is a row per day per card, which nobody reads until they open one.
	 */
	let prices = $state<CardPrices | null>(null);
	// Keyed by the version rather than by the card: switching from the plain
	// version to the prestige is a different request for the same id.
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
	let selected = $state<number | null>(null);

	$effect(() => {
		const open = card;
		if (!open) return;

		untrack(async () => {
			const key = `${open.id}|${open.version}`;
			prices = null;
			selected = null;
			pricesFor = key;
			const [result, error] = await api
				.request('cards.cards.prices', {
					params: { id: String(open.id) },
					query: { printing: open.version }
				})
				.safe();
			// Discarded if the reader has already moved to another version.
			if (!error && pricesFor === key) prices = result.data;
		});
	});

	const printings = $derived(prices?.variants ?? []);
	const shown = $derived(
		printings.find((entry) => entry.printingId === selected) ?? printings[0] ?? null
	);

	$effect(() => {
		const front = shown?.frontArt ?? null;
		const back = shown?.backArt ?? null;
		// Only when it actually moves: the reader's own choice of finish is the
		// only thing that should redraw the picture beside this list.
		if (front !== art.front || back !== art.back) art = { front, back };
	});

	// Only for somebody who has a collection to compare against: for everyone else
	// this is a request that can only answer 401, in front of a catalog that is
	// otherwise open.
	$effect(() => {
		if (authState.isAuthenticated) ownedState.load();
	});

	/**
	 * The language a tap counts in; see collectionLocaleState. Copies in another
	 * language are their own rows, shown beside the count rather than folded into
	 * it - a +1 that moved a number made of two languages would add to one and
	 * appear to add to both.
	 */
	const locale = $derived(collectionLocaleState.locale);

	let owning = $state<number | null>(null);

	/**
	 * Sets how many of one finish you have, from the list of them.
	 *
	 * The count is sent outright rather than as a difference: two taps racing each
	 * other would otherwise both add one to the number each of them read. The
	 * badge is updated from what was asked for rather than by re-reading it, so it
	 * moves under the finger.
	 */
	async function setOwned(entry: Printing, next: number) {
		if (!card || next < 0) return;

		// Read once: the language may be changed while the request is out, and the
		// count belongs to the one it was sent in.
		const language = locale;
		owning = entry.printingId;
		const [, error] = await api
			.request('collection.collection.set_printing', {
				params: { id: String(entry.printingId) },
				body: { locale: language, quantity: next }
			})
			.safe();
		owning = null;

		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}

		ownedState.set(card.id, entry.printingId, entry.variant, language, next);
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
		<!-- Drawn with the counts it governs, which only exist in the browser: the
			 remembered language is not known to the server, and a picker rendered
			 there would hydrate pointing at the wrong one. Wraps rather than
			 scrolls - five short words, and a hidden language is one nobody picks. -->
		{#if authState.isAuthenticated && ownedState.ready}
			<div
				class="flex flex-wrap items-center gap-1.5"
				role="group"
				aria-label={m.catalog_owned_locale()}
			>
				<span class="text-xs text-muted-foreground">{m.catalog_owned_locale()}</span>
				{#each CARD_LOCALES as option (option)}
					<button
						type="button"
						aria-pressed={option === locale}
						class="rounded-md border px-2 py-0.5 text-xs transition-colors {option === locale
							? 'border-primary bg-primary/10 font-medium'
							: 'border-border text-muted-foreground hover:bg-muted'}"
						onclick={() => collectionLocaleState.set(option)}
					>
						{LOCALE_LABELS[option] ?? option}
					</button>
				{/each}
			</div>
		{/if}

		<!-- Every finish of the version, one line each: its own price, and for a
			 reader with an account its own count. A list rather than the strip of
			 chips it replaced, so each finish can be added without first being
			 picked - the prestige foil is one tap, not two. Tapping the name
			 still picks it, which redraws the picture and the chart. The price sits
			 under the name rather than beside it so the name keeps its width on a
			 phone, next to the count and its two buttons. -->
		<ul class="flex flex-col divide-y divide-border rounded-md border border-border">
			{#each printings as entry (entry.printingId)}
				{@const here = ownedState.ofPrinting(entry.printingId, locale)}
				{@const elsewhere = ownedState.ofVariant(entry.printingId) - here}
				<li
					class="flex items-center gap-2 px-2.5 py-1.5 {entry.printingId === shown?.printingId
						? 'bg-primary/10'
						: ''}"
				>
					<button
						type="button"
						class="flex min-w-0 flex-1 flex-col items-start text-left"
						aria-pressed={entry.printingId === shown?.printingId}
						onclick={() => (selected = entry.printingId)}
					>
						<span class="max-w-full truncate text-sm font-medium">
							{printingLabel(entry.variant)}
						</span>
						<span class="max-w-full truncate text-[0.7rem] text-muted-foreground tabular-nums">
							{entry.set}
							{entry.number} ·
							{entry.amount === null
								? m.catalog_printing_unpriced()
								: money({ amount: entry.amount, currency: entry.currency })}
						</span>
						<!-- A line of its own: after the set and the price it was the part a
							 phone cut off, and it is the one that explains a zero. -->
						{#if elsewhere > 0}
							<span class="text-[0.7rem] text-muted-foreground">
								{m.catalog_owned_elsewhere({ count: elsewhere })}
							</span>
						{/if}
					</button>

					{#if authState.isAuthenticated && ownedState.ready}
						<span
							class="min-w-6 shrink-0 rounded-full border px-1.5 text-center text-xs font-semibold tabular-nums {ownedClass(
								here
							)}"
							title={m.catalog_owned_count({ count: here })}
						>
							{here}
						</span>
						<Button
							variant="outline"
							size="icon"
							class="size-8"
							aria-label={m.catalog_owned_remove({ printing: printingLabel(entry.variant) })}
							disabled={owning !== null || here === 0}
							onclick={() => setOwned(entry, here - 1)}
						>
							<Minus class="size-4" aria-hidden="true" />
						</Button>
						<Button
							variant="outline"
							size="icon"
							class="size-8"
							aria-label={m.catalog_owned_add({ printing: printingLabel(entry.variant) })}
							disabled={owning !== null}
							onclick={() => setOwned(entry, here + 1)}
						>
							<Plus class="size-4" aria-hidden="true" />
						</Button>
					{/if}
				</li>
			{/each}
		</ul>

		{#if !authState.isAuthenticated}
			<!-- The control that would have been here needs somebody to count for, so
				 it is replaced by the ask rather than shown disabled: a reader can see
				 what an account is for at the moment it starts to be worth one. -->
			<SignInPrompt message={m.collection_needs_account()} />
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
