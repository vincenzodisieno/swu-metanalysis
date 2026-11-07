<script lang="ts">
	import { tick, untrack } from 'svelte';
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { encodeListQuery, type ListFilter, type ListQuery } from '$shared/list_query';
	import { printingFamily } from '$shared/star_wars';
	import type { CollectionView } from '$shared/catalog';
	import { cardPreviewState } from '$lib/card-preview.svelte';
	import { pointerState } from '$lib/pointer.svelte';
	import { ownedClass, ownedState } from '$lib/owned.svelte';
	import { authState } from '$lib/auth.svelte';
	import { toastState } from '$lib/toast.svelte';
	import { collectionLocaleState } from '$lib/collection-locale.svelte';
	import { COPY_LOCALES, copyLocaleLabel, errorOf } from '$lib/collection.svelte';
	import Heart from '@lucide/svelte/icons/heart';
	import Button from '$lib/components/common/Button.svelte';
	import { aspectDot } from '$lib/aspects';
	import type { Registry } from '$api-registry/schema';
	import {
		aspectLabels,
		catalogHref,
		readCatalogUrl,
		tileFinishes,
		type CatalogCard,
		type CatalogFinish
	} from '$lib/catalog.svelte';
	import Tabs from '$lib/components/common/Tabs.svelte';
	import CatalogFilters from '$lib/components/cards/CatalogFilters.svelte';
	import CollectionBar from '$lib/components/cards/CollectionBar.svelte';
	import LoansPanel from '$lib/components/cards/LoansPanel.svelte';

	type CatalogSet = { code: string; name: string | null; mainSet: boolean };

	/**
	 * `seed` and `seedSets` are what the server fetched for this address, or null
	 * when it fetched nothing (a navigation from inside the app). `locked` is the
	 * filter a facet page stands for, always sent and never shown.
	 */
	let {
		seed,
		seedSets,
		locked = []
	}: {
		seed: { data: CatalogCard[]; total: number } | null;
		seedSets: CatalogSet[] | null;
		locked?: ListFilter[];
	} = $props();

	const PER_PAGE = 60;

	const initial = untrack(() => readCatalogUrl(page.url));
	const lockedFields = untrack(() => locked.map((filter) => filter.field));

	let set = $state(initial.set);
	let search = $state(initial.search);
	let view = $state<CollectionView | ''>(initial.view);
	let query = $state<ListQuery>(initial.query);
	let collecting = $state(false);

	/** What is sent: the panel's filters, plus the facet's, which nothing can remove. */
	const sent = $derived(
		encodeListQuery({
			filters: [
				...query.filters.filter((filter) => !lockedFields.includes(filter.field)),
				...locked
			],
			sort: query.sort
		})
	);

	// Headings name a stretch of the catalog in its own order; sorted by cost,
	// the stretches are gone and a heading would only interrupt the grid.
	const headed = $derived(query.sort.length === 0);

	let cards = $state<CatalogCard[]>(untrack(() => seed?.data ?? []));
	let total = $state(untrack(() => seed?.total ?? 0));
	let pageNumber = $state(1);
	let loading = $state(false);
	let loadError = $state(false);
	let done = $state(untrack(() => (seed ? seed.data.length >= seed.total : false)));

	/**
	 * What the reader had scrolled to, kept in the history entry.
	 *
	 * The grid is built a page at a time as somebody scrolls, so coming back from
	 * a card would otherwise land on the first sixty cards again, and the browser
	 * would restore a scroll position into a document that no longer reaches it.
	 * Capped, because this rides in the history entry.
	 */
	const SNAPSHOT_CARDS = 600;

	export const snapshot = {
		capture: () => ({
			cards: cards.slice(0, SNAPSHOT_CARDS),
			page: Math.min(pageNumber, Math.ceil(SNAPSHOT_CARDS / PER_PAGE)),
			done,
			total,
			set,
			search,
			view,
			query,
			collecting,
			scrollY: window.scrollY
		}),
		restore: (value: {
			cards: CatalogCard[];
			page: number;
			done: boolean;
			total: number;
			set: string;
			search: string;
			view: CollectionView | '';
			query: ListQuery;
			collecting: boolean;
			scrollY?: number;
		}) => {
			cards = value.cards;
			pageNumber = value.page;
			done = value.done;
			total = value.total;
			set = value.set;
			search = value.search;
			view = value.view;
			query = value.query;
			collecting = value.collecting;
			answered = question;
			/*
			 * Whatever the page asked on the way in is moot now. It is dropped by
			 * the attempt counter, and a dropped answer never clears `loading` -
			 * left set, it stopped every later page from loading at the bottom.
			 */
			attempt += 1;
			loading = false;
			loadError = false;
			/*
			 * SvelteKit puts the scroll back before it restores a snapshot, into a
			 * grid that was still empty and too short to reach it, so the reader
			 * came back to the top of their binder. Put back again here, once the
			 * rows are drawn.
			 */
			const y = value.scrollY ?? 0;
			void tick().then(() => window.scrollTo(0, y));
		}
	};

	/**
	 * Every set the catalog holds, asked for rather than listed here: the promo,
	 * judge and convention sets are in the database too, and the strip scrolls.
	 */
	let catalogSets = $state<CatalogSet[]>(untrack(() => seedSets ?? []));

	$effect(() => {
		if (untrack(() => seedSets) !== null) return;
		untrack(async () => {
			const [result, error] = await api.request('cards.cards.sets', {}).safe();
			if (!error) catalogSets = result.data;
		});
	});

	/*
	 * One tab per group, not per set. The code is the label because it is what
	 * fits, and the full name is the tooltip.
	 */
	const setTabs = $derived([
		{ id: '', label: m.catalog_all_sets() },
		...catalogSets.map((entry) => ({
			id: entry.code,
			label: entry.code,
			title: entry.name ?? entry.code
		}))
	]);

	/**
	 * The address is the view: a filtered catalog has a link of its own, and a
	 * reader sending "look at these" sends exactly what they see. `replaceState`,
	 * because a filter is not a page the back button should walk through.
	 */
	$effect(() => {
		const next = catalogHref(new URL(window.location.href), { set, search, view, query });
		if (next.href === window.location.href) return;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with its own parameters changed, not a route to resolve
		untrack(() => replaceState(next, page.state));
	});

	function money(price: { amount: number; currency: string }): string {
		return new Intl.NumberFormat(undefined, {
			style: 'currency',
			currency: price.currency
		}).format(price.amount);
	}

	// A filter change is a different list, not more of the same one, so the
	// accumulated pages are dropped rather than appended to.
	/**
	 * The question the rows on screen answer. A change of filters is a new one
	 * and empties the grid; the same one again - the server's seed, or a restore
	 * coming back to it - is not, and leaves the rows where they are.
	 */
	const question = $derived(JSON.stringify([set, sent, search, view]));
	let answered = untrack(() => (seed ? question : null));

	$effect(() => {
		const current = question;
		if (current === answered) return;
		answered = current;
		cards = [];
		pageNumber = 1;
		done = false;
		untrack(() => load(1));
	});

	/**
	 * Which request the rows on screen belong to, bumped by every read and by a
	 * restore: an answer to a question nobody is asking any more is dropped.
	 */
	let attempt = 0;

	async function load(next: number) {
		if (loading && next !== 1) return;
		loading = true;
		const mine = (attempt += 1);
		const [result, error] = await api
			.request('cards.cards.index', {
				query: {
					page: next,
					perPage: PER_PAGE,
					set: set || undefined,
					search: search || undefined,
					collection: view || undefined,
					q: sent
				}
			})
			.safe();
		if (mine !== attempt) return;
		loading = false;
		if (error) {
			loadError = true;
			return;
		}
		loadError = false;
		cards = next === 1 ? result.data : [...cards, ...result.data];
		total = result.metadata.total;
		pageNumber = next;
		done = cards.length >= result.metadata.total;
		// The observer speaks only when the bottom comes into view, and a page
		// that did not push it back out leaves it in view and silent.
		if (bottomInView && !done) void load(pageNumber + 1);
	}

	let bottomInView = false;

	/**
	 * The next page, asked for a screen or so before the end rather than at it,
	 * so somebody counting their way down a set does not wait at every sixtieth
	 * card.
	 */
	function sentinel(node: HTMLElement) {
		const observer = new IntersectionObserver(
			(entries) => {
				bottomInView = entries[0].isIntersecting;
				if (bottomInView && !loading && !done) void load(pageNumber + 1);
			},
			{ rootMargin: '0px 0px 800px 0px' }
		);
		observer.observe(node);
		return { destroy: () => observer.disconnect() };
	}

	$effect(() => {
		if (authState.isAuthenticated) ownedState.load();
	});

	/** The figures in the bar, asked again a moment after the counting stops. */
	let refresh = $state(0);
	let refreshTimer: ReturnType<typeof setTimeout> | undefined;
	function refreshSoon() {
		clearTimeout(refreshTimer);
		refreshTimer = setTimeout(() => (refresh += 1), 800);
	}

	/**
	 * One copy more or less of one printing of the tile, in the language chosen.
	 *
	 * Every finish of the version has its row - the plain one, its foil, the
	 * hyperspace and its foil - because a binder is sorted by card, not by
	 * finish, and getting through it should not mean opening the cards that
	 * happen to be shiny.
	 */
	let counting = $state<number | null>(null);

	async function adjust(card: CatalogCard, finish: CatalogFinish, delta: 1 | -1) {
		const locale = collectionLocaleState.locale;
		const next = ownedState.ofPrinting(finish.id, locale) + delta;
		if (next < 0) return;

		counting = finish.id;
		const [, error] = await api
			.request('collection.collection.set_printing', {
				params: { id: String(finish.id) },
				body: { locale, quantity: next }
			})
			.safe();
		counting = null;

		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		ownedState.set(card.id, finish.id, finish.variantType, locale, next);
		refreshSoon();
	}

	/**
	 * Where each part of the view starts - leaders, bases, each aspect, the
	 * showcases, the prestiges, each prize kit - asked of the server, since the
	 * grid only holds what has been scrolled to. A part far down is reached by
	 * loading the pages up to it and landing on its first card.
	 */
	type Part = Registry['cards.cards.catalog_index']['types']['response']['data'][number];
	let parts = $state<Part[]>([]);
	let jumping = $state<number | null>(null);

	$effect(() => {
		const asked = question;
		untrack(async () => {
			const [result, error] = await api
				.request('cards.cards.catalog_index', {
					query: {
						set: set || undefined,
						search: search || undefined,
						collection: view || undefined,
						q: sent
					}
				})
				.safe();
			if (asked === question) parts = error ? [] : result.data;
		});
	});

	const ASPECT_LABEL = aspectLabels();
	const partLabel = (part: Part) =>
		part.kind === 'leader'
			? m.catalog_part_leaders()
			: part.kind === 'base'
				? m.catalog_part_bases()
				: part.kind === 'aspect'
					? (ASPECT_LABEL[part.value as keyof typeof ASPECT_LABEL] ?? part.value ?? '')
					: part.kind === 'neutral'
						? m.catalog_part_neutral()
						: part.kind === 'token'
							? m.catalog_part_tokens()
							: (part.value ?? '');

	async function goTo(part: Part) {
		jumping = part.offset;
		// A ceiling, for a view whose index and rows disagree mid-way.
		for (let step = 0; cards.length <= part.offset && !done && step < 40; step++) {
			if (loading) await new Promise((wake) => setTimeout(wake, 120));
			else await load(pageNumber + 1);
		}
		jumping = null;
		await tick();
		const card = cards[part.offset];
		document
			.getElementById(card ? `tile-${card.printingUid}` : '')
			?.scrollIntoView({ block: 'start', behavior: 'smooth' });
	}

	let wishing = $state(false);
	let wishBusy = $state(false);

	type WishMode = 'playset' | 'one' | 'version' | 'printing';
	const WISH_MODES: { mode: WishMode; title: () => string; hint: () => string }[] = [
		{ mode: 'playset', title: m.catalog_wish_playset, hint: m.catalog_wish_playset_hint },
		{ mode: 'one', title: m.catalog_wish_one, hint: m.catalog_wish_one_hint },
		{ mode: 'version', title: m.catalog_wish_version, hint: m.catalog_wish_version_hint },
		{ mode: 'printing', title: m.catalog_wish_printing, hint: m.catalog_wish_printing_hint }
	];

	async function wishView(mode: WishMode) {
		wishBusy = true;
		const [result, error] = await api
			.request('wishlist.wishlist.add_catalog', {
				body: {
					set: set || undefined,
					search: search || undefined,
					collection: view || undefined,
					q: sent,
					mode,
					source: set ? (catalogSets.find((entry) => entry.code === set)?.name ?? set) : null
				}
			})
			.safe();
		wishBusy = false;
		if (error) {
			toastState.error(errorOf(error) ?? m.common_error_generic());
			return;
		}
		wishing = false;
		toastState.success(
			m.catalog_wish_done({
				added: result.data.added,
				raised: result.data.raised,
				missing: result.data.missing
			})
		);
	}

	/** The card's page, opened on the version this tile is. */
	function cardHref(card: CatalogCard): string {
		const href = resolve('/(site)/(public)/cards/[id]', { id: String(card.id) });
		const family = printingFamily(card.variantType ?? 'Standard');
		return family === 'Standard' ? href : `${href}?version=${encodeURIComponent(family)}`;
	}

	const landscape = (card: CatalogCard) => card.type === 'Leader' || card.type === 'Base';
	const fullName = (card: CatalogCard) =>
		card.subtitle ? `${card.name} — ${card.subtitle}` : card.name;

	function preview(card: CatalogCard, event: MouseEvent) {
		if (pointerState.coarse) return;
		cardPreviewState.showArt(
			{ front: card.frontArt, back: card.backArt, name: fullName(card) },
			event.clientX,
			event.clientY
		);
	}
</script>

<div class="flex flex-col gap-4">
	<Tabs tabs={setTabs} active={set} onChange={(id) => (set = id)} />

	<CatalogFilters bind:query bind:search locked={lockedFields} />

	<CollectionBar bind:view bind:collecting {set} {refresh} />

	<!-- What stays in reach while scrolling a long set: the language the copies
		 go in, while counting, and on a phone the parts of the view to jump to.
		 Sticky under the header; on a wide screen the parts sit beside the grid
		 instead. -->
	{#if collecting || parts.length > 0}
		<div
			class="sticky z-20 -mx-4 flex flex-col gap-2 border-b border-border bg-background/95 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-md sm:border {collecting
				? ''
				: 'lg:hidden'}"
			style="top: var(--app-top-inset, 0px)"
		>
			{#if collecting}
				<div
					class="-mx-1 flex min-w-0 gap-1 overflow-x-auto px-1"
					role="group"
					aria-label={m.catalog_collect_locale()}
				>
					{#each COPY_LOCALES as locale (locale ?? '')}
						<button
							type="button"
							aria-pressed={collectionLocaleState.locale === locale}
							class="shrink-0 rounded-md border px-2 py-1 text-xs whitespace-nowrap {collectionLocaleState.locale ===
							locale
								? 'border-primary bg-primary/10 text-primary'
								: 'border-border text-muted-foreground'}"
							onclick={() => collectionLocaleState.set(locale)}
						>
							{copyLocaleLabel(locale)}
						</button>
					{/each}
				</div>
			{/if}
			{#if parts.length > 0}
				<nav
					class="-mx-1 flex min-w-0 gap-1 overflow-x-auto px-1 lg:hidden"
					aria-label={m.catalog_parts()}
				>
					{#each parts as part (part.offset)}
						<button
							type="button"
							class="inline-flex shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-xs whitespace-nowrap text-muted-foreground disabled:opacity-50"
							disabled={jumping !== null}
							onclick={() => goTo(part)}
						>
							{#if part.kind === 'aspect' && part.value}
								<span class="size-2 rounded-full {aspectDot(part.value)}"></span>
							{/if}
							{partLabel(part)}
						</button>
					{/each}
				</nav>
			{/if}
		</div>
	{/if}

	{#if view === 'lent' || view === 'borrowed'}
		<LoansPanel
			direction={view === 'lent' ? 'out' : 'in'}
			{refresh}
			onchange={() => {
				refresh += 1;
				// The grid under "Lent out" loses a card once its last copy is back.
				cards = [];
				untrack(() => load(1));
			}}
		/>
	{/if}

	<div class="flex flex-wrap items-baseline justify-between gap-2">
		<span class="text-sm text-muted-foreground">{m.catalog_count({ count: total })}</span>
		{#if authState.isAuthenticated && total > 0 && !wishing}
			<button
				type="button"
				class="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
				onclick={() => (wishing = true)}
			>
				<Heart class="size-3.5" aria-hidden="true" />
				{m.catalog_wish_open()}
			</button>
		{/if}
	</div>

	<!-- Every card in the view at once - "a playset of the whole base set" -
		 rather than card by card from each card's page. Asked first, because it
		 is a few hundred wishes in one tap. -->
	{#if wishing}
		<div class="flex flex-col gap-3 rounded-lg border border-border bg-card p-3">
			<div class="flex flex-col gap-0.5">
				<span class="text-sm font-medium">{m.catalog_wish_title({ count: total })}</span>
				<span class="text-xs text-muted-foreground">{m.catalog_wish_hint()}</span>
			</div>
			<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
				{#each WISH_MODES as option (option.mode)}
					<button
						type="button"
						class="flex flex-col items-start gap-0.5 rounded-md border border-border p-2.5 text-left hover:border-primary/60 hover:bg-primary/5 disabled:opacity-50"
						disabled={wishBusy}
						onclick={() => wishView(option.mode)}
					>
						<span class="text-sm font-medium">{option.title()}</span>
						<span class="text-xs text-muted-foreground">{option.hint()}</span>
					</button>
				{/each}
			</div>
			<div>
				<Button size="sm" variant="ghost" onclick={() => (wishing = false)}>
					{m.catalog_wish_cancel()}
				</Button>
			</div>
		</div>
	{/if}

	{#if loadError}
		<p class="text-sm text-destructive">{m.common_error_loading()}</p>
	{:else if cards.length === 0 && !loading}
		<p class="text-sm text-muted-foreground">{m.catalog_empty()}</p>
	{/if}

	<!-- items-start, and no aspect ratio on the art: leaders and bases are printed
		 landscape while units and events are portrait, so a fixed box would
		 letterbox half the catalog. -->
	<div class="lg:grid lg:grid-cols-[minmax(0,1fr)_10rem] lg:items-start lg:gap-4">
		<div
			class="grid grid-cols-2 items-start gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
		>
			<!-- Keyed with the heading too: a prize two event kits handed out is listed
			 under each of them. -->
			{#each cards as card, index (`${card.printingUid}|${card.section}`)}
				{#if headed && card.section && card.section !== cards[index - 1]?.section}
					<h2
						class="col-span-full mt-4 flex items-center gap-3 text-xs font-semibold tracking-wide text-muted-foreground first:mt-0"
					>
						<span class="shrink-0">{card.section}</span>
						<span class="h-px flex-1 bg-border"></span>
					</h2>
				{/if}
				{#if headed && card.tier && (card.tier !== cards[index - 1]?.tier || card.section !== cards[index - 1]?.section)}
					<h3 class="col-span-full mt-1 text-[0.7rem] text-muted-foreground/80">{card.tier}</h3>
				{/if}
				<div id={`tile-${card.printingUid}`} class="flex scroll-mt-32 flex-col gap-1">
					<!-- eslint-disable svelte/no-navigation-without-resolve -- cardHref() resolves the route and appends the version as a query string; the rule cannot see through the call -->
					<a
						href={cardHref(card)}
						class="group flex flex-col gap-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
						onclick={() => cardPreviewState.hide()}
					>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
						<!-- The shape is declared rather than discovered, so a grid of lazy
						 images does not grow as it loads and push the rows around. -->
						<img
							src={card.frontArt}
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
					</a>
					<!-- The count sits in the text row, not over the art, and counts this
					 version: a Weekly Play tile answers for the promo, not the card. -->
					<span class="flex items-baseline justify-between gap-1.5 text-xs text-muted-foreground">
						<span class="truncate" title={card.setName ?? card.set}>{card.set} {card.number}</span>
						<span class="flex shrink-0 items-baseline gap-1.5">
							{#if card.price}
								<span class="tabular-nums">{money(card.price)}</span>
							{/if}
							{#if ownedState.ready}
								<!-- Under "for play" the count is the card's, every version
								 together, out of what a deck can hold: 1/3 is the question
								 that view asks. -->
								{@const playset = view === 'playset'}
								{@const owned = playset
									? ownedState.ofCard(card.id)
									: ownedState.ofFamily(card.id, card.variantType)}
								<span
									class="rounded border px-1 text-[0.7rem] font-semibold tabular-nums {ownedClass(
										owned
									)}"
									title={m.catalog_owned_count({ count: owned })}
								>
									{owned}{#if playset}/{landscape(card) ? 1 : 3}{/if}
								</span>
							{/if}
						</span>
					</span>
					{#if card.variantType && card.variantType !== 'Standard'}
						<span class="truncate text-[0.7rem] text-muted-foreground" title={card.variantType}>
							{card.variantType}
						</span>
					{/if}
					{#if collecting && ownedState.ready}
						<!-- Outside the link, so a tap on + counts a copy instead of opening
						 the card; and big enough to hit with a thumb at a table. -->
						<ul class="flex flex-col gap-1">
							{#each tileFinishes(card) as finish (finish.id)}
								{@const here = ownedState.ofPrinting(finish.id, collectionLocaleState.locale)}
								{@const printing = `${fullName(card)} — ${finish.variantType}`}
								<li class="flex items-center gap-1">
									<span
										class="min-w-0 flex-1 truncate text-[0.7rem] text-muted-foreground"
										title="{finish.variantType} · {finish.set} {finish.number}"
									>
										{finish.label}
									</span>
									<button
										type="button"
										class="flex size-8 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground disabled:opacity-40"
										aria-label={m.catalog_owned_remove({ printing })}
										disabled={here === 0 || counting === finish.id}
										onclick={() => adjust(card, finish, -1)}
									>
										<Minus class="size-4" aria-hidden="true" />
									</button>
									<span
										class="min-w-5 text-center text-sm font-semibold tabular-nums"
										aria-live="polite">{here}</span
									>
									<button
										type="button"
										class="flex size-8 shrink-0 items-center justify-center rounded-md border border-primary/50 text-primary hover:bg-primary/10 disabled:opacity-40"
										aria-label={m.catalog_owned_add({ printing })}
										disabled={counting === finish.id}
										onclick={() => adjust(card, finish, 1)}
									>
										<Plus class="size-4" aria-hidden="true" />
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{/each}
		</div>

		{#if parts.length > 0}
			<!-- Beside the grid on a wide screen, in reach wherever the grid has been
			 scrolled to: a set is a few hundred cards, and its parts are where a
			 reader is going. -->
			<nav
				class="sticky hidden max-h-[calc(100vh-2rem)] flex-col gap-0.5 overflow-y-auto lg:flex"
				style="top: calc(var(--app-top-inset, 0px) + 1rem)"
				aria-label={m.catalog_parts()}
			>
				<span class="px-2 pb-1 text-xs font-medium text-muted-foreground">{m.catalog_parts()}</span>
				{#each parts as part (part.offset)}
					<button
						type="button"
						class="flex items-center gap-1.5 rounded px-2 py-1 text-left text-xs text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
						disabled={jumping !== null}
						onclick={() => goTo(part)}
					>
						{#if part.kind === 'aspect' && part.value}
							<span class="size-2 shrink-0 rounded-full {aspectDot(part.value)}"></span>
						{/if}
						<span class="truncate">{partLabel(part)}</span>
					</button>
				{/each}
			</nav>
		{/if}
	</div>

	{#if !done}
		<div use:sentinel class="h-8 text-center text-sm text-muted-foreground">
			{#if loading}{m.common_loading_more()}{/if}
		</div>
	{/if}
</div>
