<script lang="ts">
	import Copy from '@lucide/svelte/icons/copy';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import FlaskConical from '@lucide/svelte/icons/flask-conical';
	import Info from '@lucide/svelte/icons/info';
	import LayoutGrid from '@lucide/svelte/icons/layout-grid';
	import List from '@lucide/svelte/icons/list';
	import { untrack } from 'svelte';
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath, leaderParts } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import { api } from '$lib/services/client';
	import { cardArtState } from '$lib/cards.svelte';
	import { compareWithArchetype, sideboardShares, type ArchetypeCards } from '$lib/deck-comparison';
	import { copyText, deckText } from '$lib/deck-export';
	import { toastState } from '$lib/toast.svelte';
	import { formatDate } from '$lib/utils';
	import AspectSpread from '$lib/components/meta/AspectSpread.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import DeckName from '$lib/components/common/DeckName.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import CostCurve from '$lib/components/entry/CostCurve.svelte';
	import DeckList from '$lib/components/entry/DeckList.svelte';
	import DeckRun from '$lib/components/entry/DeckRun.svelte';
	import VersusArchetype from '$lib/components/entry/VersusArchetype.svelte';
	import KarabastButton from '$lib/components/decks/KarabastButton.svelte';
	import InProgress from '$lib/components/tournaments/InProgress.svelte';
	import { encodeListQuery, type ListFilter } from '$shared/list_query';
	import type { PageProps } from './$types';
	import { NO_FIGURE } from '$lib/figures';
	import { marketText, priceState } from '$lib/prices.svelte';
	import PriceSettings from '$lib/components/common/PriceSettings.svelte';

	let { data }: PageProps = $props();

	const entry = $derived(data.entry);
	const known = $derived(entry.leader !== 'Unknown');
	const title = $derived(known ? leaderParts(entry.leader).character : entry.playerName);

	/**
	 * The base the deck actually played, which is not what it is counted as: fourteen
	 * different bases stand behind "Vigilance", and which one was chosen is part of the list.
	 */
	const basePrinting = $derived(entry.baseCard?.name ?? entry.base);

	type View = 'list' | 'cards';
	let view = $state<View>('list');
	const VIEWS = [
		{ id: 'list', label: m.deck_view_list(), icon: List },
		{ id: 'cards', label: m.deck_view_cards(), icon: LayoutGrid }
	];

	/**
	 * Fetched from the browser rather than in the load: how a list differs from its
	 * archetype is the second question somebody asks of it, never the first. Against the
	 * other lists of the same set and format, and never this one: with the list itself
	 * counted in, a card only it plays read as "3% of lists".
	 */
	let archetype = $state.raw<ArchetypeCards | null>(null);

	$effect(() => {
		const id = entry.id;
		cardArtState.load();
		untrack(() => loadArchetype(id));
	});

	async function loadArchetype(id: number) {
		archetype = null;
		if (!known || entry.mainDeck.length === 0) return;
		const { set, format } = entry.tournament;
		const filters: ListFilter[] = [{ field: 'set', operator: 'eq', value: set }];
		if (format) filters.push({ field: 'format', operator: 'eq', value: format });
		const [result] = await api
			.request('meta.meta.deck_cards', {
				query: {
					leader: entry.leader,
					base: entry.base,
					excludeEntry: id,
					q: encodeListQuery({ filters, sort: [] })
				}
			})
			.safe();
		if (result && id === entry.id) archetype = result.data;
	}

	const comparison = $derived(archetype ? compareWithArchetype(entry, archetype) : null);
	const sideShares = $derived(archetype ? sideboardShares(archetype) : null);

	const spread = $derived(
		entry.mainDeck.map((slot) => ({ aspects: slot.card?.aspects ?? [], copies: slot.quantity }))
	);

	/** What became of the published list, said here rather than left to melee. */
	const note = $derived.by(() => {
		if (entry.deckState === 'invalid') return m.deck_state_invalid();
		if (entry.deckState === 'partial') return m.deck_state_partial();
		if (entry.mainDeck.length > 0) return null;
		return entry.decklistUrl ? m.deck_state_unread() : m.deck_not_published();
	});

	const cost = $derived(entry.cost[priceState.source]);
	const total = $derived(marketText(priceState.source, cost?.total ?? null, 0));

	async function copyList() {
		const { leaderCard, baseCard, mainDeck, sideboard } = entry;
		const text = deckText({
			leader: [leaderCard?.name, leaderCard?.subtitle].filter(Boolean).join(' | ') || null,
			base: baseCard?.name ?? null,
			main: mainDeck,
			side: sideboard
		});
		if (await copyText(text)) toastState.success(m.deck_export_copied());
		else toastState.error(m.deck_export_copy_failed());
	}
</script>

{#snippet figure(label: string, value: string, hint?: string)}
	<div class="flex min-w-0 flex-col" title={hint}>
		<dt class="text-[0.8125rem] text-muted-foreground">{label}</dt>
		<dd class="font-display text-xl leading-6 font-semibold tabular-nums">{value}</dd>
	</div>
{/snippet}

<div class="flex flex-col gap-5">
	<div class="flex flex-col gap-2">
		<PageTitle {title} back={resolve('/decklists')} backLabel={m.decklists_back()}>
			{#snippet leading()}
				{#if known}
					<DeckName
						leader={entry.leader}
						base={entry.base}
						aspect={entry.aspect}
						size="lg"
						text={false}
						class="mr-1"
					/>
				{/if}
			{/snippet}
		</PageTitle>
		{#if known}
			<a
				href={archetypePath(entry.leader, entry.base)}
				class="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:underline"
			>
				<span class="size-2 rounded-full {aspectDot(entry.aspect)}"></span>
				<span class="font-medium text-foreground">{basePrinting}</span>
				{#if basePrinting !== entry.base}
					{m.deck_base_counted_as({ archetype: entry.base })}
				{/if}
			</a>
		{/if}
		<p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
			<a
				href={resolve('/(site)/(public)/players/[id]', { id: String(entry.playerId) })}
				class="font-medium text-foreground hover:underline"
			>
				{entry.playerName}
			</a>
			<a
				href={resolve('/(site)/(public)/tournaments/[id]', { id: String(entry.tournament.id) })}
				class="inline-flex items-center gap-1.5 hover:underline"
			>
				<CountryFlag country={entry.tournament.country} />
				{entry.tournament.name}
			</a>
			<FormatBadge format={entry.tournament.format} />
			<span class="tabular-nums">{formatDate(entry.tournament.date)}</span>
		</p>
	</div>

	<dl class="grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-10">
		{#if entry.tournament.finished}
			{@render figure(
				m.players_placement(),
				m.deck_rank_of({ rank: entry.rank ?? '—', players: entry.tournament.players })
			)}
		{:else}
			<InProgress />
		{/if}
		{@render figure(
			m.meta_record(),
			`${entry.record.wins}-${entry.record.losses}${entry.record.draws > 0 ? `-${entry.record.draws}` : ''}`
		)}
		{#if entry.mainDeck.length > 0}
			{@render figure(m.deck_cards_label(), `${entry.mainCount} + ${entry.sideboardCount}`)}
		{/if}
		{#if entry.mainDeck.length > 0}
			<div class="flex min-w-0 flex-col items-start">
				<dt class="text-[0.8125rem] text-muted-foreground">{m.deck_cost()}</dt>
				<dd class="font-display text-xl leading-6 font-semibold tabular-nums">
					{total ?? NO_FIGURE}
				</dd>
				<dd class="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
					<PriceSettings inline />
					<!-- Said with the total: a list missing a third of its prices has a total that
						 reads as authoritative and is not. -->
					{#if cost && cost.missing > 0}
						{m.deck_cost_partial({ missing: cost.missing })}
					{:else if cost}
						{m.deck_cost_source()}
					{/if}
				</dd>
			</div>
		{/if}
	</dl>

	{#if note}
		<p
			class="flex items-start gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
		>
			<Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
			{note}
		</p>
	{/if}

	{#if entry.mainDeck.length > 0}
		<div class="flex flex-wrap items-center gap-2">
			<Button size="sm" href="{resolve('/lists/import')}?entry={entry.id}">
				<FlaskConical class="size-4" aria-hidden="true" />
				{m.deck_check()}
			</Button>
			<Button size="sm" variant="outline" onclick={copyList}>
				<Copy class="size-4" aria-hidden="true" />
				{m.deck_copy()}
			</Button>
			{#if entry.decklistUrl}
				<!-- melee is one of the sites Karabast reads a link from, so the published list is
					 what it gets: the cards the player registered, not our reading of them. -->
				<KarabastButton payload={entry.decklistUrl} />
				<Button
					size="sm"
					variant="ghost"
					href={entry.decklistUrl}
					{...{ target: '_blank', rel: 'noreferrer' }}
				>
					melee.gg
					<ExternalLink class="size-3.5" aria-hidden="true" />
				</Button>
			{/if}
			<Segmented
				label={m.deck_view_label()}
				segments={VIEWS}
				value={view}
				onchange={(id) => (view = id as View)}
				iconOnly
				class="ml-auto"
			/>
		</div>
	{/if}

	<div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
		{#if entry.mainDeck.length > 0}
			<div class="flex min-w-0 flex-col gap-6">
				<DeckList title={m.deck_main()} slots={entry.mainDeck} total={entry.mainCount} {view} />
				{#if entry.sideboard.length > 0}
					<DeckList
						title={m.deck_sideboard()}
						slots={entry.sideboard}
						total={entry.sideboardCount}
						{view}
						shares={sideShares}
						note={view === 'list' && sideShares ? m.deck_side_note() : undefined}
					/>
				{/if}
			</div>
		{/if}

		<div class="grid min-w-0 items-start gap-6 md:grid-cols-2 xl:grid-cols-1">
			{#if entry.run.length > 0}
				<DeckRun {entry} />
			{/if}
			{#if entry.mainDeck.length > 0}
				<div class="flex min-w-0 flex-col gap-6">
					<CostCurve slots={entry.mainDeck} />
					{#if archetype}
						<VersusArchetype {entry} {comparison} />
					{/if}
					<div class="rounded-lg border border-border bg-card p-3">
						<AspectSpread items={spread} />
					</div>
				</div>
			{/if}
		</div>
	</div>
</div>
