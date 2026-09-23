<script lang="ts">
	import { untrack } from 'svelte';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { formatDate } from '$lib/utils';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import Badge from '$lib/components/common/Badge.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import { toastState } from '$lib/toast.svelte';
	import type { Registry } from '$api-registry/schema';

	type Unresolved = Registry['cards.cards.unresolved']['types']['response']['data'][number];
	type CardOption = { id: number; name: string; subtitle: string | null; set: string };

	let names = $state<Unresolved[]>([]);
	let loading = $state(true);
	let loadError = $state(false);

	/** The name whose picker is open, keyed as the list keys its rows. */
	let editing = $state<string | null>(null);
	let picked = $state<CardOption[]>([]);
	let saving = $state(false);

	const rowKey = (entry: Unresolved) => `${entry.slot}|${entry.name}`;

	async function load() {
		const [result, error] = await api.request('cards.cards.unresolved', {}).safe();
		loading = false;
		if (error) {
			loadError = true;
			return;
		}
		loadError = false;
		names = result.data;
	}

	$effect(() => {
		untrack(load);
	});

	/**
	 * The catalog is searched for the kind of card the name was scraped as: a
	 * leader slot can only ever be answered by a leader, and offering the other
	 * eight hundred cards is how the wrong one gets picked.
	 */
	const SLOT_TYPES: Record<Unresolved['slot'], string> = {
		leader: 'Leader',
		base: 'Base',
		deck: 'Unit,Event,Upgrade'
	};

	function cardSearch(slot: Unresolved['slot']) {
		return async (search: string): Promise<CardOption[]> => {
			const [result, error] = await api
				.request('cards.cards.search', { query: { q: search.trim(), types: SLOT_TYPES[slot] } })
				.safe();
			return error ? [] : result.data;
		};
	}

	const cardLabel = (card: CardOption) =>
		`${card.name}${card.subtitle ? ` | ${card.subtitle}` : ''}${card.set ? ` (${card.set})` : ''}`;

	function toggle(entry: Unresolved) {
		editing = editing === rowKey(entry) ? null : rowKey(entry);
		picked = [];
	}

	async function attach(entry: Unresolved) {
		const card = picked[0];
		if (!card || saving) return;

		saving = true;
		const [result, error] = await api
			.request('cards.cards.alias', { body: { name: entry.name, cardId: card.id } })
			.safe();
		saving = false;

		if (error) {
			toastState.error(m.unresolved_resolve_error());
			return;
		}

		const { deckCards, leaders, bases } = result.data;
		toastState.success(
			m.unresolved_resolved({
				name: entry.name,
				card: cardLabel(card),
				rows: deckCards + leaders + bases
			})
		);

		editing = null;
		picked = [];
		// Re-read rather than dropping the row here: one alias can answer several
		// names at once - every spelling that normalises to the same key - and the
		// list is the only thing that knows which ones went with it.
		await load();
	}

	/**
	 * The same answer, for this list and no other.
	 *
	 * An alias is a statement about every list that ever writes those words, and
	 * some names cannot carry one: `Coupe` in a French sideboard is not a card at
	 * all, and `lando caltissian / Les Yes Ouverts` was typed from memory. The
	 * honest scope for those is the row they appear on.
	 */
	async function attachOnce(entry: Unresolved, deck: Unresolved['decks'][number]) {
		const card = picked[0];
		if (!card || saving) return;

		saving = true;
		const [, error] = await api
			.request('cardSlots.cards.assign_slot', {
				body: { entryId: deck.entryId, name: entry.name, cardId: card.id }
			})
			.safe();
		saving = false;

		if (error) {
			toastState.error(m.unresolved_resolve_error());
			return;
		}

		toastState.success(
			m.unresolved_resolved_once({
				name: entry.name,
				card: cardLabel(card),
				player: deck.player ?? m.unresolved_unknown_player()
			})
		);

		editing = null;
		picked = [];
		await load();
	}

	/*
	 * Where the name was scraped from, which is what decides how much it costs.
	 * A missing leader or base takes its deck out of the archetype table
	 * altogether; a missing decklist slot only costs that card its picture.
	 */
	const slotLabels = $derived<Record<Unresolved['slot'], string>>({
		leader: m.unresolved_slot_leader(),
		base: m.unresolved_slot_base(),
		deck: m.unresolved_slot_deck()
	});

	const slotVariants: Record<Unresolved['slot'], 'destructive' | 'warning' | 'outline'> = {
		leader: 'destructive',
		base: 'destructive',
		deck: 'warning'
	};

	const totalEntries = $derived(names.reduce((sum, entry) => sum + entry.entries, 0));
</script>

<div class="flex flex-col gap-6">
	<PageTitle title={m.unresolved_title()} subtitle={m.unresolved_subtitle()} />

	{#if loadError}
		<p class="text-sm text-destructive">{m.common_error_loading()}</p>
	{:else if loading}
		<p class="text-sm text-muted-foreground">{m.common_loading()}</p>
	{:else if names.length === 0}
		<p class="text-sm text-muted-foreground">{m.unresolved_empty()}</p>
	{:else}
		<p class="text-sm text-muted-foreground">
			{m.unresolved_count({ names: names.length, entries: totalEntries })}
		</p>

		<div class="flex flex-col gap-3">
			{#each names as entry (`${entry.slot}|${entry.name}`)}
				<Card>
					<div class="flex flex-col gap-3">
						<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
							<!-- The name exactly as it was scraped, monospaced: the whole point
								 is to see a trailing space or a swapped letter. -->
							<code class="text-sm font-semibold break-all">{entry.name}</code>
							<Badge variant={slotVariants[entry.slot]}>{slotLabels[entry.slot]}</Badge>
							<span class="text-xs text-muted-foreground">
								{m.unresolved_seen({
									entries: entry.entries,
									tournaments: entry.tournaments
								})}
								{#if entry.lastSeen}
									· {m.unresolved_last_seen({ date: formatDate(entry.lastSeen) })}
								{/if}
							</span>
						</div>

						<ul class="flex flex-col gap-1 text-xs">
							{#each entry.decks as deck (deck.entryId)}
								<li class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
									<a
										href={resolve('/(site)/(public)/entries/[id]', { id: String(deck.entryId) })}
										class="font-medium text-primary hover:underline"
									>
										{deck.player ?? m.unresolved_unknown_player()}
									</a>
									<a
										href={resolve('/(site)/(public)/tournaments/[id]', {
											id: String(deck.tournamentId)
										})}
										class="text-muted-foreground hover:underline"
									>
										{deck.tournament}
									</a>
									{#if deck.date}
										<span class="text-muted-foreground">{formatDate(deck.date)}</span>
									{/if}
									{#if editing === rowKey(entry) && entry.slot === 'deck' && picked.length > 0}
										<Button
											variant="ghost"
											size="sm"
											disabled={saving}
											onclick={() => attachOnce(entry, deck)}
										>
											{m.unresolved_only_here()}
										</Button>
									{/if}
								</li>
							{/each}
							{#if entry.entries > entry.decks.length}
								<li class="text-muted-foreground">
									{m.unresolved_more({ count: entry.entries - entry.decks.length })}
								</li>
							{/if}
						</ul>

						{#if editing === rowKey(entry)}
							<div class="flex flex-col gap-2 border-t border-border pt-3">
								<Autocomplete
									label={m.unresolved_resolve_card()}
									hint={m.unresolved_resolve_hint()}
									single
									bind:selected={picked}
									fetcher={cardSearch(entry.slot)}
									getId={(card: CardOption) => card.id}
									getLabel={cardLabel}
								/>
								{#if entry.slot === 'deck'}
									<p class="text-xs text-muted-foreground">{m.unresolved_only_here_hint()}</p>
								{/if}
								<div class="flex flex-wrap gap-2">
									<Button
										size="sm"
										disabled={picked.length === 0 || saving}
										onclick={() => attach(entry)}
									>
										{m.unresolved_resolve_save()}
									</Button>
									<Button variant="ghost" size="sm" onclick={() => toggle(entry)}>
										{m.common_cancel()}
									</Button>
								</div>
							</div>
						{:else}
							<div>
								<Button variant="outline" size="sm" onclick={() => toggle(entry)}>
									{m.unresolved_resolve()}
								</Button>
							</div>
						{/if}
					</div>
				</Card>
			{/each}
		</div>
	{/if}
</div>
