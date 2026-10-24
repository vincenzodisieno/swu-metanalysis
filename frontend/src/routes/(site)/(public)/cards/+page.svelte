<script lang="ts">
	import { untrack } from 'svelte';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { encodeListQuery } from '$shared/list_query';
	import { cardPreviewState } from '$lib/card-preview.svelte';
	import { pointerState } from '$lib/pointer.svelte';
	import type { CardType } from '$lib/cards.svelte';
	import Tabs from '$lib/components/common/Tabs.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import { ownedClass, ownedState } from '$lib/owned.svelte';
	import { authState } from '$lib/auth.svelte';
	import { printingFamily } from '$shared/star_wars';
	import type { PageProps } from './$types';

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

	/**
	 * The catalog opens on every set with no type filter, which is exactly what
	 * the server fetched - so the first run of the effect below has nothing to
	 * ask for. Spent on that first run either way: from then on the reader owns
	 * the tab strip and the type picker.
	 */
	let seeded = server.cards !== null;

	/**
	 * What the reader had scrolled to, kept in the history entry.
	 *
	 * The grid is built a page at a time as somebody scrolls, so coming back from
	 * a card - which is now a page rather than a panel - would otherwise land on
	 * the first sixty cards again, and the browser would restore a scroll
	 * position into a document that no longer reaches it. Restoring the rows
	 * themselves is what makes the scroll restore mean anything.
	 *
	 * Capped, because this rides in the history entry: somebody who has scrolled
	 * through eight hundred cards gets the top of that back and one more request
	 * for the rest, which is the cheaper end of the trade.
	 */
	const SNAPSHOT_CARDS = 600;

	export const snapshot = {
		capture: () => ({
			cards: cards.slice(0, SNAPSHOT_CARDS),
			page: Math.min(page, Math.ceil(SNAPSHOT_CARDS / PER_PAGE)),
			done,
			set,
			types: selectedTypes
		}),
		restore: (value: {
			cards: CatalogCard[];
			page: number;
			done: boolean;
			set: string;
			types: TypeOption[];
		}) => {
			cards = value.cards;
			page = value.page;
			done = value.done;
			set = value.set;
			selectedTypes = value.types;
			// The filters are being restored, not changed: without this the effect
			// below reads them as a new query and throws the rows away.
			seeded = true;
			attempt += 1;
		}
	};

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

	/**
	 * Which request the rows on screen belong to.
	 *
	 * Bumped by every read and by a restore, and checked once the answer is back:
	 * coming back from a card, the effect below starts fetching page one before
	 * the snapshot has been handed over, and without this that answer landed a
	 * moment later and wiped the rows that had just been restored.
	 */
	let attempt = 0;

	async function load(next: number) {
		if (loading) return;
		loading = true;
		const mine = (attempt += 1);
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
		if (mine !== attempt) return;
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

	// The counts under the tiles. Nothing else on this page asked for them, so
	// they appeared only once a card page had been opened in the same visit.
	$effect(() => {
		if (authState.isAuthenticated) ownedState.load();
	});

	/**
	 * The card's page, opened on the version this tile is.
	 *
	 * Without the version a prestige tile opened the plain card: the right page,
	 * showing a different object from the one that was tapped.
	 */
	function cardHref(card: CatalogCard): string {
		const href = resolve('/(site)/(public)/cards/[id]', { id: String(card.id) });
		const family = printingFamily(card.variantType ?? 'Standard');
		return family === 'Standard' ? href : `${href}?version=${encodeURIComponent(family)}`;
	}

	/** Leaders and bases are printed sideways; everything else stands up. */
	const landscape = (card: CatalogCard) => card.type === 'Leader' || card.type === 'Base';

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
</script>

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
		<!-- Keyed with the heading too: a prize two event kits handed out is listed
			 under each of them. -->
		{#each cards as card, index (`${card.printingUid}|${card.section}`)}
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
			<!-- A link, not a button that opens a panel: the card has a page of its
				 own now, and a panel over the grid has no address to send anybody and
				 no way back that a browser understands. -->
			<!-- eslint-disable svelte/no-navigation-without-resolve -- cardHref() resolves the route and appends the version as a query string; the rule cannot see through the call -->
			<a
				href={cardHref(card)}
				class="group flex flex-col gap-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
				onclick={() => cardPreviewState.hide()}
			>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
				<!-- The shape is declared rather than discovered.
					 A lazy image has no height until it decodes, so a grid of them grows
					 as it loads: rows above the viewport pushing everything down is what
					 made coming back from a card land a few rows off from where the
					 reader left. Leaders and bases are landscape, everything else is
					 portrait, and `object-contain` means declaring it crops nothing. -->
				<img
					src={art(card)}
					alt={fullName(card)}
					loading="lazy"
					decoding="async"
					class="w-full cursor-zoom-in rounded object-contain transition-transform group-hover:scale-105 {landscape(
						card
					)
						? 'aspect-7/5'
						: 'aspect-5/7'}"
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
			</a>
		{/each}
	</div>

	{#if !done}
		<div use:sentinel class="h-8 text-center text-sm text-muted-foreground">
			{#if loading}{m.common_loading_more()}{/if}
		</div>
	{/if}
</div>
