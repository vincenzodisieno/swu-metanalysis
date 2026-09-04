<script lang="ts">
	import { untrack } from 'svelte';
	import FlipHorizontal from '@lucide/svelte/icons/flip-horizontal';
	import ImageOff from '@lucide/svelte/icons/image-off';
	import X from '@lucide/svelte/icons/x';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { encodeListQuery } from '$shared/list_query';
	import { PRICE_SOURCE_LABELS } from '$shared/prices';
	import { formatDate } from '$lib/utils';
	import { cardPreviewState } from '$lib/card-preview.svelte';
	import { pointerState } from '$lib/pointer.svelte';
	import type { CardType } from '$lib/cards.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Tabs from '$lib/components/common/Tabs.svelte';
	import TrendChart from '$lib/components/common/TrendChart.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import { errorOf, printingsOf, type PrintingOption } from '$lib/collection.svelte';
	import { ownedClass, ownedState } from '$lib/owned.svelte';
	import CardHolding from '$lib/components/cards/CardHolding.svelte';
	import SignInPrompt from '$lib/components/auth/SignInPrompt.svelte';
	import { authState } from '$lib/auth.svelte';
	import type { PageProps } from './$types';
	import { toastState } from '$lib/toast.svelte';
	import { getLocale } from '$lib/paraglide/runtime';

	type CatalogCard = Registry['cards.cards.index']['types']['response']['data'][number];
	type TypeOption = { id: CardType; label: string };

	const PER_PAGE = 60;

	let set = $state('');
	let selectedTypes = $state<TypeOption[]>([]);
	// Sent as a ListQuery rather than as the `type` parameter, which takes one
	// value: several types at once is an `in`, and that is what `q` spells.
	const typeQuery = $derived(
		selectedTypes.length === 0
			? undefined
			: encodeListQuery({
					filters: [{ field: 'type', operator: 'in', value: selectedTypes.map((o) => o.id) }],
					sort: []
				})
	);

	const typeLabels = $derived<Record<string, string>>({
		Leader: m.card_type_leader(),
		Base: m.card_type_base(),
		Unit: m.card_type_unit(),
		Event: m.card_type_event(),
		Upgrade: m.card_type_upgrade()
	});
	const typeOptions = $derived(
		(['Leader', 'Base', 'Unit', 'Event', 'Upgrade'] as const).map((id) => ({
			id,
			label: typeLabels[id]
		}))
	);

	async function searchTypes(search: string): Promise<TypeOption[]> {
		const needle = search.trim().toLowerCase();
		return typeOptions.filter((option) => option.label.toLowerCase().includes(needle));
	}

	let { data }: PageProps = $props();

	/* Seeded from the server; see the meta page for why the read is untracked. */
	const server = untrack(() => data);

	let cards = $state<CatalogCard[]>(server.cards ?? []);
	let total = $state(0);
	let page = $state(1);
	let loading = $state(false);
	let loadError = $state(false);
	let done = $state(false);
	let selected = $state<CatalogCard | null>(null);

	/**
	 * The catalog opens on every set with no type filter, which is exactly what
	 * the server fetched - so the first run of the effect below has nothing to
	 * ask for. Spent on that first run either way: from then on the reader owns
	 * the tab strip and the type picker.
	 */
	let seeded = server.cards !== null;

	/**
	 * Every set the catalog holds, asked for rather than listed here.
	 *
	 * It used to be SET_IN_ORDER, which is the ten expansions - so the promo,
	 * judge and convention sets were in the database and reachable by nothing.
	 * The API returns the expansions first and the rest after, and the strip
	 * scrolls, so the sets anyone opens daily stay one click away.
	 */
	let catalogSets = $state<{ code: string; name: string | null; mainSet: boolean }[]>(
		server.sets ?? []
	);

	$effect(() => {
		if (server.sets !== null) return;
		untrack(async () => {
			const [result, error] = await api.request('cards.cards.sets', {}).safe();
			if (!error) catalogSets = result.data;
		});
	});

	// The code is the label because it is what fits, and the full name is the
	// tooltip: nobody reads `PSHD` and thinks "Shadows of the Galaxy prereleases".
	/*
	 * One tab per group, not per set. A weekly-play promo, a prerelease and a
	 * token sheet are printings of the expansion they came with, and the small
	 * judge and convention sets are read together - so `SOROP` is the tail of
	 * `SOR`, and `J24` and `J25` share one tab. Inside a tab each set gets a
	 * heading of its own; see `section` on the card.
	 */
	const setTabs = $derived([
		{ id: '', label: m.catalog_all_sets() },
		...catalogSets.map((entry) => ({
			id: entry.code,
			label: entry.code,
			title: entry.name ?? entry.code
		}))
	]);

	function money(price: { amount: number; currency: string }): string {
		return new Intl.NumberFormat(undefined, {
			style: 'currency',
			currency: price.currency
		}).format(price.amount);
	}

	/**
	 * The open card's price and its history, fetched when it opens.
	 *
	 * Not carried by the grid: the list already ships sixty cards a page and the
	 * history is a row per day per card, which nobody reads until they open one.
	 */
	type CardPrices = Registry['cards.cards.prices']['types']['response']['data'];

	let prices = $state<CardPrices | null>(null);
	// Keyed by the version rather than by the card: opening the prestige row of
	// a card already on screen is a different request for the same id.
	let pricesFor = $state<string | null>(null);

	$effect(() => {
		const card = selected;
		if (!card) return;

		untrack(async () => {
			prices = null;
			printing = null;
			pricesFor = card.printingUid;
			const [result, error] = await api
				.request('cards.cards.prices', {
					params: { id: String(card.id) },
					// The version that was opened, so what comes back is its
					// finishes rather than every printing the card ever had.
					query: { printing: card.variantType }
				})
				.safe();
			// Discarded if the reader has already moved to another card.
			if (!error && pricesFor === card.printingUid) prices = result.data;
		});
	});

	/**
	 * Which finish of this version the reader is looking at.
	 *
	 * A version is one entry and several products - the plain printing, its
	 * foil, the hyperspace art and that art's foil - and they are not versions
	 * of one price: a hyperspace foil routinely runs many times its plain twin.
	 * So each is quoted on its own line and the chart follows whichever is
	 * chosen, rather than averaging them into a figure that describes no copy
	 * anyone can buy.
	 */
	let printing = $state<string | null>(null);

	const printings = $derived(prices?.variants ?? []);
	const shown = $derived(
		printings.find((entry) => entry.variant === printing) ?? printings[0] ?? null
	);

	/*
	 * The same printings, by row id rather than by the shop's word for a finish.
	 *
	 * The strip above is priced, and prices are filed under the finish a shop
	 * sells - which is not what a collection counts. Owning something means
	 * owning one `card_variants` row, so the two lists are matched on the
	 * publisher's own label to turn the one the reader clicked into an id.
	 */
	// Only for somebody who has a collection to compare against: for everyone
	// else this is a request that can only answer 401, in front of a catalog that
	// is otherwise open.
	$effect(() => {
		if (authState.isAuthenticated) ownedState.load();
	});

	let ownable = $state<PrintingOption[]>([]);
	let owning = $state(false);
	/** Bumped after a count changes, so the holdings panel below reloads. */
	let holdingVersion = $state(0);

	const ownablePrinting = $derived(
		shown ? (ownable.find((row) => row.variantType === shown.variant) ?? null) : null
	);

	$effect(() => {
		const card = selected;
		if (!card) {
			ownable = [];
			return;
		}
		printingsOf(card.id).then((rows) => (ownable = rows));
	});

	/**
	 * Sets how many of this printing you have, from the picture of it.
	 *
	 * Two buttons rather than a form: the question asked while looking at a card
	 * is "have I got this, and how many", and the answer moves by one. The
	 * language is the one the site is being read in, which is the language of
	 * the copies somebody reading in Italian is most likely holding; a different
	 * language is a row of its own and is set from the collection page.
	 *
	 * The count is sent outright rather than as a difference: two taps racing
	 * each other would otherwise both add one to the number each of them read.
	 * The badge is updated from what was asked for rather than by re-reading it,
	 * so it moves under the finger.
	 */
	async function setOwned(next: number) {
		const target = ownablePrinting;
		if (!target || next < 0) return;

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

		ownedState.set(selected!.id, target.id, target.variantType, next);
		holdingVersion += 1;
	}

	/*
	 * The publisher's own names for its printings, so nothing has to be
	 * translated into a vocabulary of ours. Only the plain one reads badly as
	 * "Standard" beside a price, and gets a word instead.
	 */
	const printingLabel = (variant: string) =>
		variant === 'Standard' ? m.catalog_printing_normal() : variant;

	/**
	 * The figure to lead with: today's price, or the last one recorded.
	 *
	 * The two can exist apart. A price import covers the sets it was asked for,
	 * while the history reaches back over whatever the archive held - so a card
	 * can have a month of readings and no current row, and gating the whole
	 * block on the current one hid the history along with it.
	 */
	/**
	 * The picture the detail draws: the finish on show, falling back to the
	 * version's own.
	 *
	 * One picture, not two. A hyperspace is a different piece of art, so
	 * choosing it replaces what is on screen - drawing it underneath instead
	 * left the plain printing above it and read as a card with two fronts.
	 */
	const shownArt = $derived(shown?.frontArt ?? selected?.frontArt ?? null);
	const shownBackArt = $derived(shown?.backArt ?? selected?.backArt ?? null);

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

	// A filter change is a different list, not more of the same one, so the
	// accumulated pages are dropped rather than appended to. load() is untracked
	// because it reads the same state it writes - tracked, the effect would
	// re-run itself.
	$effect(() => {
		void set;
		void typeQuery;
		if (seeded) {
			seeded = false;
			return;
		}
		cards = [];
		page = 1;
		done = false;
		untrack(() => load(1));
	});

	async function load(next: number) {
		if (loading) return;
		loading = true;
		const [result, error] = await api
			.request('cards.cards.index', {
				query: {
					page: next,
					perPage: PER_PAGE,
					set: set || undefined,
					q: typeQuery
				}
			})
			.safe();
		loading = false;
		if (error) {
			loadError = true;
			return;
		}
		loadError = false;
		cards = next === 1 ? result.data : [...cards, ...result.data];
		total = result.metadata.total;
		page = next;
		done = cards.length >= result.metadata.total;
	}

	// The sentinel sits below the last row; reaching it asks for the next page.
	function sentinel(node: HTMLElement) {
		const observer = new IntersectionObserver((entries) => {
			if (entries[0].isIntersecting && !loading && !done) void load(page + 1);
		});
		observer.observe(node);
		return { destroy: () => observer.disconnect() };
	}

	// The address the catalog stores, not one built from set and number: the
	// publisher hashes its file names, so there is nothing to build.
	const art = (card: CatalogCard) => card.frontArt;
	const backArt = (card: CatalogCard) => card.backArt;
	const fullName = (card: CatalogCard) =>
		card.subtitle ? `${card.name} — ${card.subtitle}` : card.name;

	// The grid thumbnails are too small to read a card on, same as the table
	// thumbnails elsewhere, so they feed the shared hover overlay. By URL rather
	// than by name: the catalog already knows the printing it is drawing.
	// Skipped on touch: a tap opens the detail overlay below anyway, and touch
	// fires mouseenter without a matching mouseleave, which would otherwise
	// leave this preview stuck open.
	function preview(card: CatalogCard, event: MouseEvent) {
		if (pointerState.coarse) return;
		cardPreviewState.showArt(
			{ front: art(card), back: backArt(card), name: fullName(card) },
			event.clientX,
			event.clientY
		);
	}

	// Ctrl is not reachable on a touch device, so the detail overlay carries its
	// own flip control instead of relying on the hover preview's modifier.
	let showBack = $state(false);
	function open(card: CatalogCard) {
		selected = card;
		showBack = false;
		cardPreviewState.hide();
	}
</script>

{#snippet stat(label: string, value: string | number | null)}
	{#if value !== null && value !== ''}
		<div class="flex justify-between gap-4 border-b border-border py-1.5 last:border-0">
			<dt class="text-muted-foreground">{label}</dt>
			<dd class="text-right font-medium">{value}</dd>
		</div>
	{/if}
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.catalog_title()} subtitle={m.catalog_subtitle()} />

	<Tabs tabs={setTabs} active={set} onChange={(id) => (set = id)} />

	<div class="flex flex-col gap-3 sm:flex-row sm:items-center">
		<div class="w-full sm:max-w-56">
			<Autocomplete
				bind:selected={selectedTypes}
				fetcher={searchTypes}
				getId={(option) => option.id}
				getLabel={(option) => option.label}
				placeholder={m.catalog_all_types()}
			/>
		</div>
		<span class="text-sm text-muted-foreground sm:ml-auto">
			{m.catalog_count({ count: total })}
		</span>
	</div>

	{#if loadError}
		<p class="text-sm text-destructive">{m.common_error_loading()}</p>
	{:else if cards.length === 0 && !loading}
		<p class="text-sm text-muted-foreground">{m.catalog_empty()}</p>
	{/if}

	<!-- items-start, and no aspect ratio on the art: leaders and bases are printed
		 landscape while units and events are portrait, so a fixed box would
		 letterbox half the catalog. -->
	<div class="grid grid-cols-2 items-start gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
		{#each cards as card, index (card.printingUid)}
			<!-- Two levels of heading, both spanning the grid so they break the row
				 rather than sitting in a cell as if they were cards. The first marks
				 the set or the award programme; the second, quieter, marks what the
				 card was handed out for - a programme runs to fifty cards, and the
				 programme alone still leaves a wall. -->
			{#if card.section && card.section !== cards[index - 1]?.section}
				<h2
					class="col-span-full mt-4 flex items-center gap-3 text-xs font-semibold tracking-wide text-muted-foreground first:mt-0"
				>
					<span class="shrink-0">{card.section}</span>
					<span class="h-px flex-1 bg-border"></span>
				</h2>
			{/if}
			{#if card.tier && (card.tier !== cards[index - 1]?.tier || card.section !== cards[index - 1]?.section)}
				<h3 class="col-span-full mt-1 text-[0.7rem] text-muted-foreground/80">{card.tier}</h3>
			{/if}
			<button
				type="button"
				class="group flex flex-col gap-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
				onclick={() => open(card)}
			>
				<img
					src={art(card)}
					alt={fullName(card)}
					loading="lazy"
					decoding="async"
					class="w-full cursor-zoom-in rounded transition-transform group-hover:scale-105"
					onmouseenter={(event) => preview(card, event)}
					onmousemove={(event) =>
						!pointerState.coarse && cardPreviewState.move(event.clientX, event.clientY)}
					onmouseleave={() => !pointerState.coarse && cardPreviewState.hide()}
				/>
				<span class="truncate text-xs font-medium" title={fullName(card)}>{card.name}</span>
				<!-- The count sits in the text row, not over the art: a badge on the
					 picture lands on whatever the illustration happens to be there and
					 is unreadable half the time. This row already has a plain
					 background, and it is where the eye goes for the set and the price.
					 It counts *this* printing - the tile is a printing, so a Weekly Play
					 tile answers for the promo and not for the card. -->
				<span class="flex items-baseline justify-between gap-1.5 text-xs text-muted-foreground">
					<span class="truncate" title={card.setName ?? card.set}>{card.set} {card.number}</span>
					<span class="flex shrink-0 items-baseline gap-1.5">
						{#if card.price}
							<span class="tabular-nums">{money(card.price)}</span>
						{/if}
						<!-- Drawn only once the counts are in: a tile claiming zero while
							 still loading is the one wrong answer a collection can give. -->
						{#if ownedState.ready}
							{@const owned = ownedState.ofFamily(card.id, card.variantType)}
							<span
								class="rounded border px-1 text-[0.7rem] font-semibold tabular-nums {ownedClass(
									owned
								)}"
								title={m.catalog_owned_count({ count: owned })}
							>
								{owned}
							</span>
						{/if}
					</span>
				</span>
				{#if card.variantType && card.variantType !== 'Standard'}
					<!-- Which version this entry is, which is the only thing telling it
						 from the plain printing of the same card beside it. The plain one
						 says nothing: it is what a card is unless stated otherwise. -->
					<span class="truncate text-[0.7rem] text-muted-foreground" title={card.variantType}>
						{card.variantType}
					</span>
				{/if}
			</button>
		{/each}
	</div>

	{#if !done}
		<div use:sentinel class="h-8 text-center text-sm text-muted-foreground">
			{#if loading}{m.common_loading_more()}{/if}
		</div>
	{/if}
</div>

{#if selected}
	<!-- A detail overlay rather than a route: the list response already carries
		 every field, so opening a card costs no request. -->
	<div
		class="fixed inset-0 z-40 flex items-center justify-center bg-background/80 p-4 backdrop-blur"
		role="presentation"
		onclick={() => (selected = null)}
	>
		<div role="presentation" onclick={(event) => event.stopPropagation()} class="w-full max-w-2xl">
			<Card class="max-h-[85vh] overflow-y-auto">
				<div class="flex items-start justify-between gap-4">
					<div class="min-w-0">
						<h2 class="truncate text-lg font-semibold">{selected.name}</h2>
						{#if selected.subtitle}
							<p class="truncate text-sm text-muted-foreground">{selected.subtitle}</p>
						{/if}
					</div>
					<Button
						variant="ghost"
						size="icon"
						aria-label={m.catalog_close()}
						onclick={() => (selected = null)}
					>
						<X class="size-4" aria-hidden="true" />
					</Button>
				</div>

				<div class="mt-4 grid gap-4 sm:grid-cols-[minmax(0,14rem)_1fr]">
					{#if selected.frontArt}
						<div class="flex flex-col gap-2 self-start">
							<img
								src={showBack ? (shownBackArt ?? shownArt) : shownArt}
								alt={fullName(selected)}
								class="w-full rounded"
							/>
							{#if shownBackArt}
								<Button variant="outline" size="sm" onclick={() => (showBack = !showBack)}>
									<FlipHorizontal class="size-4" aria-hidden="true" />
									{showBack ? m.catalog_show_front() : m.catalog_show_back()}
								</Button>
							{/if}
						</div>
					{:else}
						<div class="flex aspect-5/7 items-center justify-center rounded bg-muted">
							<ImageOff class="size-6 text-muted-foreground" aria-hidden="true" />
						</div>
					{/if}

					<dl class="text-sm">
						{@render stat(m.catalog_set(), selected.setName ?? selected.set)}
						{@render stat(m.catalog_number(), `${selected.set} ${selected.number}`)}
						{@render stat(m.catalog_type(), typeLabels[selected.type] ?? selected.type)}
						{@render stat(m.catalog_rarity(), selected.rarity)}
						{@render stat(m.catalog_cost(), selected.cost)}
						{@render stat(m.catalog_power(), selected.power)}
						{@render stat(m.catalog_hp(), selected.hp)}
						{@render stat(m.catalog_aspects(), selected.aspects.join(', '))}
						{@render stat(m.catalog_arenas(), selected.arenas.join(', '))}
						{@render stat(m.catalog_traits(), selected.traits.join(', '))}
					</dl>

					{#if selected}
						<CardHolding cardId={selected.id} refresh={holdingVersion} />
					{/if}

					{#if printings.length > 0}
						<div class="flex flex-col gap-3 border-t border-border pt-3 sm:col-span-2">
							<!-- One row per finish, each its own price: see `printing`. The
								 strip scrolls rather than wrapping so a version with four of
								 them does not push the dialog wider than a phone. Picking one
								 redraws the picture above rather than adding a second. -->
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
								<!-- The control that would have been here needs somebody to
									 count for, so it is replaced by the ask rather than shown
									 disabled: a reader can see what an account is for at the
									 moment it starts to be worth one. -->
								<SignInPrompt message={m.collection_needs_account()} />
							{:else if ownablePrinting}
								{@const owned = ownedState.ofVariant(ownablePrinting.id)}
								<div class="flex flex-wrap items-center gap-2">
									<span class="text-xs text-muted-foreground">
										{m.catalog_owned_of_printing({ printing: ownablePrinting.variantType })}
									</span>
									<span
										class="min-w-6 rounded-full border px-2 text-center text-xs font-semibold tabular-nums {ownedClass(
											owned
										)}"
									>
										{owned}
									</span>
									<Button
										variant="outline"
										size="sm"
										disabled={owning || owned === 0}
										onclick={() => setOwned(owned - 1)}
									>
										-1
									</Button>
									<Button
										variant="outline"
										size="sm"
										disabled={owning}
										onclick={() => setOwned(owned + 1)}
									>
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
				</div>
			</Card>
		</div>
	</div>
{/if}
