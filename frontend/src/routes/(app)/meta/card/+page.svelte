<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Table, { type Column } from '$lib/components/common/Table.svelte';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { encodeListQuery } from '$shared/list_query';
	import type { Registry } from '$api-registry/schema';

	type Report = Registry['meta.meta.card_meta']['types']['response']['data'];
	type Usage = Report['archetypes'][number];
	type CardOption = { id: number; name: string; subtitle: string | null; set: string };

	/**
	 * Leaders and bases live in their own columns on an entry, never in
	 * deck_cards, so offering them here would be offering a search that cannot
	 * return anything.
	 */
	const DECK_CARD_TYPES = ['Unit', 'Event', 'Upgrade'];

	let report = $state<Report | null>(null);
	let loading = $state(false);
	let loadError = $state(false);
	let picked = $state<CardOption[]>([]);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters());

	/**
	 * The selection is local state, and the URL only seeds it and then mirrors
	 * it, rather than being the source of truth.
	 *
	 * Deriving it from `page.url.searchParams` instead looked tidier and did not
	 * work: `replaceState` changes the address bar without producing a
	 * navigation, so nothing re-read the search params and picking a card left
	 * the page on its empty state.
	 */
	let cardId = $state<number | null>(Number(page.url.searchParams.get('cardId')) || null);

	// The set is a disambiguator in the picker, but a card restored from the URL
	// has only the name the report gave back - so it is appended only when known.
	const cardLabel = (card: CardOption) =>
		`${card.name}${card.subtitle ? ` | ${card.subtitle}` : ''}${card.set ? ` (${card.set})` : ''}`;

	async function searchCards(search: string): Promise<CardOption[]> {
		const [result, error] = await api
			.request('cards.cards.index', {
				query: {
					perPage: 20,
					q: encodeListQuery({
						filters: [
							{ field: 'type', operator: 'in', value: DECK_CARD_TYPES },
							...(search.trim() === ''
								? []
								: [{ field: 'name', operator: 'contains' as const, value: search.trim() }])
						],
						sort: []
					})
				}
			})
			.safe();
		if (error) return [];
		return result.data as CardOption[];
	}

	function pick(selected: CardOption[]) {
		picked = selected;
		cardId = selected[0]?.id ?? null;
		if (cardId === null) report = null;

		const next = new URL(page.url);
		if (cardId === null) next.searchParams.delete('cardId');
		else next.searchParams.set('cardId', String(cardId));
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- this is the current URL with one search param changed, not a route to resolve
		replaceState(next, page.state);
	}

	async function load(id: number, q: string) {
		loading = true;
		loadError = false;
		const [result, error] = await api
			.request('meta.meta.card_meta', { query: { cardId: id, q } })
			.safe();
		loading = false;
		if (error) {
			loadError = true;
			return;
		}
		report = result.data;
		// A card reached by link rather than by the picker still has to show its
		// name in the field.
		if (picked.length === 0) {
			picked = [{ id: result.data.cardId, name: result.data.name, subtitle: null, set: '' }];
		}
	}

	$effect(() => {
		cardArtState.load();
		if (!ready || cardId === null) return;
		load(cardId, query.param);
	});

	/**
	 * Under the floor a split is shown but never coloured. A card played by two
	 * decks that happened to win says nothing about the card, and a green number
	 * invites exactly that reading.
	 *
	 * Both sides have to clear it, not just the side running the card: an edge
	 * of +40 over the one deck in the archetype that left it out is a fact about
	 * that deck, not about the card.
	 */
	const MIN_DECKS = 3;
	const EDGE = 2;

	function deltaClass(usage: Usage): string {
		const without = usage.archetypeDecks - usage.decks;
		if (usage.delta === null || Math.min(usage.decks, without) < MIN_DECKS) {
			return 'text-muted-foreground';
		}
		if (usage.delta >= EDGE) return 'text-success';
		if (usage.delta <= -EDGE) return 'text-destructive';
		return 'text-foreground';
	}

	const pct = (value: number) => `${value.toFixed(1)}%`;

	function deckHref(usage: Usage): string {
		const params = new URLSearchParams({ leader: usage.leader, base: usage.base });
		return `${resolve('/meta/deck')}?${params}`;
	}
</script>

{#snippet deckCell(usage: Usage)}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- deckHref() resolves the route and appends the archetype as a query string; the rule cannot see through the call -->
	<a href={deckHref(usage)} class="flex min-w-0 items-center gap-2 hover:underline">
		<!-- The art goes on a phone: it costs 64px of a 390px row, and the numbers
			 it pushes off screen are what the page is for. The name and the aspect
			 dot still say which deck this is. -->
		<CardImage
			name={usage.leader}
			type="Leader"
			class="hidden h-11 w-16 shrink-0 bg-muted sm:flex"
		/>
		<span class="flex min-w-0 flex-col">
			<span class="truncate text-sm font-medium" title={usage.leader}>{usage.leader}</span>
			<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
				<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(usage.aspect)}"></span>
				<span class="truncate">{usage.base}</span>
			</span>
		</span>
	</a>
{/snippet}

{#snippet inclusionCell(usage: Usage)}
	<div class="flex flex-col">
		<span class="tabular-nums">{pct(usage.inclusion)}</span>
		<span class="text-xs text-muted-foreground tabular-nums">
			{usage.decks}/{usage.archetypeDecks}
		</span>
	</div>
{/snippet}

{#snippet copiesCell(usage: Usage)}
	<span class="tabular-nums">{usage.averageCopies.toFixed(1)}</span>
{/snippet}

{#snippet withCell(usage: Usage)}
	<span class="tabular-nums">{pct(usage.winPercentage)}</span>
{/snippet}

{#snippet withoutCell(usage: Usage)}
	{#if usage.withoutWinPercentage === null}
		<span class="text-xs text-muted-foreground">{m.card_meta_no_baseline()}</span>
	{:else}
		<span class="tabular-nums">{pct(usage.withoutWinPercentage)}</span>
	{/if}
{/snippet}

{#snippet deltaCell(usage: Usage)}
	<span class="tabular-nums {deltaClass(usage)}">
		{usage.delta === null ? '—' : `${usage.delta > 0 ? '+' : ''}${usage.delta.toFixed(1)}`}
	</span>
{/snippet}

<div class="flex flex-col gap-6">
	<div class="flex flex-col gap-1">
		<a
			href={resolve('/meta')}
			class="inline-flex w-fit items-center gap-1 text-sm text-primary hover:underline"
		>
			<ChevronLeft class="size-4 shrink-0" aria-hidden="true" />
			{m.card_meta_back()}
		</a>
		<PageTitle title={m.card_meta_title()} subtitle={m.card_meta_subtitle()} />
	</div>

	<!-- Type-to-search against the catalog rather than a select of every
		 printing: there are thousands, and the list grows with every set. -->
	<div class="w-full max-w-md">
		<Autocomplete
			label={m.card_meta_picker()}
			hint={m.card_meta_picker_hint()}
			placeholder={m.filters_search()}
			single
			selected={picked}
			fetcher={searchCards}
			getId={(card: CardOption) => card.id}
			getLabel={cardLabel}
			onchange={pick}
		/>
	</div>

	<FilterBar {filters} {query} />

	{#if cardId === null}
		<p class="text-sm text-muted-foreground">{m.card_meta_prompt()}</p>
	{:else if loadError}
		<p class="text-sm text-destructive">{m.common_error_loading()}</p>
	{:else if loading && !report}
		<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
	{:else if report}
		<Card>
			<div class="flex flex-wrap items-center justify-between gap-4">
				<div class="flex min-w-0 items-center gap-3">
					<CardImage name={report.name} class="h-28 w-20 shrink-0 bg-muted" />
					<span class="truncate font-semibold" title={report.name}>{report.name}</span>
				</div>
				<span class="text-sm text-muted-foreground tabular-nums">
					{m.card_meta_reach({
						decks: report.decks,
						totalDecks: report.totalDecks,
						inclusion: report.inclusion.toFixed(1)
					})}
				</span>
			</div>
		</Card>

		{#if report.archetypes.length === 0}
			<p class="text-sm text-muted-foreground">{m.card_meta_none()}</p>
		{:else}
			<Table
				columns={[
					{ key: 'deck', header: m.card_meta_column_deck(), cell: deckCell },
					{ key: 'inclusion', header: m.card_meta_column_inclusion(), cell: inclusionCell },
					{
						key: 'copies',
						header: m.card_meta_column_copies(),
						cell: copiesCell,
						class: 'hidden sm:table-cell'
					},
					{ key: 'with', header: m.card_meta_column_with(), cell: withCell },
					{
						key: 'without',
						header: m.card_meta_column_without(),
						cell: withoutCell,
						class: 'hidden sm:table-cell'
					},
					{
						key: 'delta',
						header: m.card_meta_column_delta(),
						cell: deltaCell,
						class: 'text-right'
					} satisfies Column<Usage>
				]}
				rows={report.archetypes}
				rowKey={(usage) => `${usage.leader}\n${usage.base}`}
				{loading}
				error={loadError}
			/>
		{/if}
	{/if}
</div>
