<script lang="ts">
	import { untrack } from 'svelte';
	import FlipHorizontal from '@lucide/svelte/icons/flip-horizontal';
	import ImageOff from '@lucide/svelte/icons/image-off';
	import X from '@lucide/svelte/icons/x';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { SET_IN_ORDER } from '$shared/star_wars';
	import { encodeListQuery } from '$shared/list_query';
	import { cardPreviewState } from '$lib/card-preview.svelte';
	import { pointerState } from '$lib/pointer.svelte';
	import type { CardType } from '$lib/cards.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Tabs from '$lib/components/common/Tabs.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';

	type CatalogCard = Registry['cards.cards.index']['types']['response']['data'][number];
	type TypeOption = { id: CardType; label: string };

	const CDN = 'https://cdn.swu-db.com/images/cards';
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

	let cards = $state<CatalogCard[]>([]);
	let total = $state(0);
	let page = $state(1);
	let loading = $state(false);
	let loadError = $state(false);
	let done = $state(false);
	let selected = $state<CatalogCard | null>(null);

	const setTabs = $derived([
		{ id: '', label: m.catalog_all_sets() },
		...SET_IN_ORDER.map((code) => ({ id: code, label: code }))
	]);

	// A filter change is a different list, not more of the same one, so the
	// accumulated pages are dropped rather than appended to. load() is untracked
	// because it reads the same state it writes - tracked, the effect would
	// re-run itself.
	$effect(() => {
		void set;
		void typeQuery;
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

	const art = (card: CatalogCard) => `${CDN}/${card.set}/${card.number}.png`;
	const backArt = (card: CatalogCard) =>
		card.backArt ? `${CDN}/${card.set}/${card.number}-b.png` : null;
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
		{#each cards as card (card.id)}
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
				<span class="truncate text-xs text-muted-foreground">{card.set} {card.number}</span>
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
								src={showBack ? (backArt(selected) ?? art(selected)) : art(selected)}
								alt={fullName(selected)}
								class="w-full rounded"
							/>
							{#if selected.backArt}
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
						{@render stat(m.catalog_set(), `${selected.set} ${selected.number}`)}
						{@render stat(m.catalog_type(), typeLabels[selected.type] ?? selected.type)}
						{@render stat(m.catalog_rarity(), selected.rarity)}
						{@render stat(m.catalog_cost(), selected.cost)}
						{@render stat(m.catalog_power(), selected.power)}
						{@render stat(m.catalog_hp(), selected.hp)}
						{@render stat(m.catalog_aspects(), selected.aspects.join(', '))}
						{@render stat(m.catalog_arenas(), selected.arenas.join(', '))}
						{@render stat(m.catalog_traits(), selected.traits.join(', '))}
					</dl>
				</div>
			</Card>
		</div>
	</div>
{/if}
