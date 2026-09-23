<script lang="ts">
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Info from '@lucide/svelte/icons/info';
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import { aspectDot, aspectSurface } from '$lib/aspects';
	import { cardArtState, type CardType } from '$lib/cards.svelte';
	import { GROUP_ORDER, compareCards, groupOf, type GroupKey } from '$lib/deck-groups';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import { formatDate, deckLabel } from '$lib/utils';
	import { PRICE_SOURCE_LABELS } from '$shared/prices';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import type { PageProps } from './$types';

	type Entry = Registry['entries.entries.show']['types']['response']['data'];
	type Slot = Entry['mainDeck'][number];

	let { data }: PageProps = $props();

	/*
	 * The list arrives with the document: the server load fetched it, and a
	 * decklist does not change while it is being read. There is nothing left for
	 * this component to wait for, so there is no waiting state either - an id
	 * that resolves to nothing is a 404 raised in the load, not an empty page.
	 */
	const entry = $derived(data.entry);

	$effect(() => {
		cardArtState.load();
	});

	/*
	 * Win and loss are states, so they take the semantic tokens rather than an
	 * aspect hue: the coloured dot beside the opponent already means "archetype"
	 * on this row, and a second saturated colour would compete with it.
	 */
	const RESULT_CLASS = {
		win: 'text-success',
		loss: 'text-destructive',
		draw: 'text-muted-foreground'
	} as const;

	const RESULT_LABEL = {
		win: m.deck_run_win,
		loss: m.deck_run_loss,
		draw: m.deck_run_draw
	} as const;

	const cost = $derived(entry?.cost ?? null);
	const costLabel = $derived(
		cost === null
			? null
			: new Intl.NumberFormat(undefined, {
					style: 'currency',
					currency: cost.currency,
					maximumFractionDigits: 0
				}).format(cost.total)
	);

	/** The archetype this list is one example of, on the page that ranks it. */
	const archetypeHref = $derived(entry === null ? null : archetypePath(entry.leader, entry.base));

	const GROUP_LABEL: Record<GroupKey, () => string> = {
		ground: m.deck_group_ground,
		space: m.deck_group_space,
		event: m.deck_group_event,
		upgrade: m.deck_group_upgrade,
		other: m.deck_group_other
	};

	function grouped(
		entries: Slot[]
	): { key: GroupKey; label: string; cards: Slot[]; count: number }[] {
		return GROUP_ORDER.map((key) => {
			const cards = entries.filter((entry) => groupOf(entry.card) === key).sort(compareCards);
			return {
				key,
				label: GROUP_LABEL[key](),
				cards,
				count: cards.reduce((sum, entry) => sum + entry.quantity, 0)
			};
		}).filter((group) => group.cards.length > 0);
	}

	/**
	 * What to call a slot: the card it resolved to, or the list's own text.
	 *
	 * A decklist registered in French writes French, and until now the page drew
	 * that text verbatim - so an Italian reader got "Barrage Dévastateur" in a
	 * list where the next row said "Collateral Damage", and neither in their own
	 * language.
	 */
	const cardLabel = (slot: Slot) =>
		slot.card
			? `${slot.card.name}${slot.card.subtitle ? ` | ${slot.card.subtitle}` : ''}`
			: slot.name;

	/**
	 * What became of the published list, said here rather than left to melee.
	 *
	 * Until now a reader who found an empty decklist had no way to tell a player
	 * who never published one from a list the event rejected, short of opening
	 * melee and reading it themselves. The four states are already recorded; this
	 * is where they are finally answered.
	 */
	const deckNote = $derived.by(() => {
		if (!entry) return null;
		if (entry.deckState === 'invalid') return m.deck_state_invalid();
		if (entry.deckState === 'partial') return m.deck_state_partial();
		if (entry.mainDeck.length > 0) return null;
		return entry.decklistUrl ? m.deck_state_unread() : m.deck_not_published();
	});

	/** Cost distribution of the main deck, counting copies rather than titles. */
	const curve = $derived.by(() => {
		const counts: Record<number, number> = {};
		for (const slot of entry?.mainDeck ?? []) {
			const cost = slot.card?.cost;
			if (cost === null || cost === undefined) continue;
			counts[cost] = (counts[cost] ?? 0) + slot.quantity;
		}
		const values = Object.values(counts);
		if (values.length === 0) return [];
		const peak = Math.max(1, ...values);
		return Object.keys(counts)
			.map(Number)
			.sort((a, b) => a - b)
			.map((cost) => ({ cost, count: counts[cost], peak }));
	});
</script>

{#snippet cardRow(slot: Slot)}
	<li class="flex items-center gap-2 py-1">
		<span
			class="w-5 shrink-0 text-right text-xs font-semibold text-muted-foreground tabular-nums"
			title={slot.card?.cost === null ? undefined : String(slot.card?.cost)}
		>
			{slot.card?.cost ?? '—'}
		</span>
		<CardImage
			name={cardLabel(slot)}
			type={slot.card?.type as CardType | undefined}
			art={slot.card ? { front: slot.card.frontArt, back: slot.card.backArt } : null}
			class="h-18 w-13 shrink-0 bg-muted"
		/>
		<!-- The catalog's name in the reader's language, and the list's own text
			 only where nothing was resolved. Both are worth having, so the raw text
			 stays on the tooltip: it is what tells you why a row is unresolved. -->
		<span class="min-w-0 flex-1 truncate text-sm" title={slot.name}>{cardLabel(slot)}</span>
		{#if slot.card?.aspects?.length}
			<span class="flex shrink-0 gap-0.5">
				{#each slot.card.aspects as aspect, i (`${aspect}-${i}`)}
					<span class="h-2 w-2 rounded-full {aspectDot(aspect)}"></span>
				{/each}
			</span>
		{/if}
		<span class="w-6 shrink-0 text-right text-sm font-semibold tabular-nums">
			{slot.quantity}
		</span>
	</li>
{/snippet}

{#snippet section(title: string, entries: Slot[], total: number)}
	<div class="flex flex-col gap-3">
		<div class="flex items-baseline justify-between">
			<h2 class="text-lg font-semibold">{title}</h2>
			<span class="text-sm text-muted-foreground tabular-nums">
				{m.deck_cards_count({ count: total })}
			</span>
		</div>
		<!-- Two columns, not three: at three the card names truncate, and a
			 decklist you cannot read the names on is not worth much. The groups
			 carry their own thin padding - a full Card inset around a list this
			 dense wastes the width the card art needs. -->
		<!-- grid-cols-1 rather than a bare grid: an implicit auto track sizes to
			 max-content, so the longest card name widened the column past the
			 viewport instead of truncating. -->
		<div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
			{#each grouped(entries) as group (group.key)}
				<Card padding={false} class="px-2 py-2 sm:px-3">
					<div class="flex items-baseline justify-between border-b border-border px-1 pb-1.5">
						<h3 class="text-sm font-medium">{group.label}</h3>
						<span class="text-xs text-muted-foreground tabular-nums">{group.count}</span>
					</div>
					<ul class="divide-y divide-border/60">
						{#each group.cards as entry (entry.name)}
							{@render cardRow(entry)}
						{/each}
					</ul>
				</Card>
			{/each}
		</div>
	</div>
{/snippet}

<div class="mx-auto flex w-full max-w-7xl flex-col gap-6">
	<PageTitle title={m.deck_title()} back={resolve('/decklists')} backLabel={m.decklists_back()} />

	{#if entry}
		<Card>
			<!-- Who brought it, where, and how it finished. The list is the page, but
				 a list with none of that attached is an anonymous pile of cards - and
				 both the player and the event are pages of their own. -->
			<div class="flex flex-wrap items-center gap-x-3 gap-y-1 pb-4 text-sm">
				<a
					href={resolve('/(site)/(public)/players/[id]', { id: String(entry.playerId) })}
					class="font-medium hover:underline"
				>
					{entry.playerName}
				</a>
				<span class="text-muted-foreground tabular-nums">
					{entry.rank ?? '—'}/{entry.tournament.players}
				</span>
				<a
					href={resolve('/(site)/(public)/tournaments/[id]', { id: String(entry.tournament.id) })}
					class="flex min-w-0 items-center gap-1.5 text-muted-foreground hover:underline"
				>
					<CountryFlag country={entry.tournament.country} />
					<span class="truncate">{entry.tournament.name}</span>
				</a>
				<FormatBadge format={entry.tournament.format} />
				<span class="text-muted-foreground tabular-nums">
					{formatDate(entry.tournament.date)}
				</span>
			</div>
			<div class="flex flex-wrap items-start justify-between gap-4">
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- archetypeHref resolves the route and appends the pair as a query string -->
				<a href={archetypeHref} class="flex min-w-0 flex-wrap gap-4 hover:underline">
					<div class="flex min-w-0 items-center gap-3">
						<CardImage name={entry.leader} type="Leader" class="h-28 w-42 shrink-0 bg-muted" />
						<div class="flex min-w-0 flex-col">
							<span class="text-xs text-muted-foreground">{m.deck_leader()}</span>
							<span class="truncate font-semibold" title={entry.leader}>{entry.leader}</span>
						</div>
					</div>
					<!-- The base gets its art alongside the leader's: this is the one page
						 with room for both, and a base is half of what identifies the deck.
						 An aspect bucket has no printing to show, so CardImage falls back to
						 a tile tinted with that aspect, carrying the name. -->
					<div class="flex min-w-0 items-center gap-3">
						<CardImage
							name={entry.base}
							type="Base"
							class="h-28 w-42 shrink-0"
							tint={aspectSurface(entry.aspect)}
						/>
						<div class="flex min-w-0 flex-col">
							<span class="text-xs text-muted-foreground">{m.deck_base()}</span>
							<span class="flex min-w-0 items-center gap-1.5 font-semibold">
								<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(entry.aspect)}"></span>
								<span class="truncate" title={entry.base}>{entry.base}</span>
							</span>
						</div>
					</div>
				</a>

				<div class="flex flex-col items-end gap-1">
					<span class="text-sm tabular-nums">
						{m.deck_main()}: <span class="font-semibold">{entry.mainCount}</span>
					</span>
					<span class="text-sm text-muted-foreground tabular-nums">
						{m.deck_sideboard()}: {entry.sideboardCount}
					</span>
					{#if cost && costLabel}
						<span class="text-sm tabular-nums">
							{m.deck_cost()}: <span class="font-semibold">{costLabel}</span>
						</span>
						<!-- The unpriced slots are quoted with the total, never hidden: a
							 list missing a third of its prices has a total that reads as
							 authoritative and is not. -->
						<span class="text-xs text-muted-foreground">
							{cost.currency === 'EUR' ? m.price_converted() + ' · ' : ''}{cost.missing > 0
								? m.deck_cost_partial({
										source: PRICE_SOURCE_LABELS[cost.source],
										missing: cost.missing
									})
								: m.deck_cost_source({ source: PRICE_SOURCE_LABELS[cost.source] })}
						</span>
					{/if}
					{#if entry.decklistUrl}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- external melee.gg decklist -->
						<a
							class="inline-flex items-center gap-1 text-xs text-primary hover:underline"
							href={entry.decklistUrl}
							target="_blank"
							rel="noreferrer"
						>
							{m.deck_source()}
							<ExternalLink class="size-3 shrink-0" aria-hidden="true" />
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{/if}
				</div>
			</div>

			{#if curve.length > 0}
				<div class="flex flex-col gap-2 pt-4">
					<span class="text-xs text-muted-foreground">{m.deck_curve()}</span>
					<div class="flex items-end gap-1.5">
						{#each curve as bar (bar.cost)}
							<div class="flex w-8 flex-col items-center gap-1">
								<span class="text-xs text-muted-foreground tabular-nums">{bar.count}</span>
								<div
									class="w-full rounded-t bg-primary"
									style="height: {Math.round((bar.count / bar.peak) * 56) + 4}px"
								></div>
								<span class="text-xs font-medium tabular-nums">{bar.cost}</span>
							</div>
						{/each}
					</div>
				</div>
			{/if}
		</Card>

		{#if entry.run.length > 0}
			<Card>
				<div class="flex items-baseline justify-between gap-3">
					<h2 class="font-semibold">{m.deck_run()}</h2>
					<span class="text-sm text-muted-foreground tabular-nums">
						{m.deck_run_record({
							wins: entry.record.wins,
							losses: entry.record.losses,
							draws: entry.record.draws
						})}
					</span>
				</div>

				<ul class="mt-1 flex flex-col divide-y divide-border">
					{#each entry.run as match, round (round)}
						<li class="flex items-center gap-3 py-2.5">
							<span class="w-16 shrink-0 text-xs text-muted-foreground sm:w-24">
								{match.round}
							</span>

							<!-- min-w-0 so a long archetype truncates instead of pushing the
								 score off a 390px screen. -->
							<!-- The leader's picture, not only its name: a round is read at a
								 glance, and a card is recognised faster than it is spelled. -->
							{#if match.opponent}
								<CardImage
									name={match.opponent.leader}
									type="Leader"
									class="h-10 w-15 shrink-0 rounded bg-muted"
								/>
							{/if}

							<div class="min-w-0 flex-1">
								{#if match.opponent}
									<a
										class="flex items-center gap-2 hover:underline"
										href={resolve('/(site)/(public)/entries/[id]', {
											id: String(match.opponent.entryId)
										})}
									>
										<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(match.opponent.aspect)}"
										></span>
										<span class="truncate text-sm font-medium">{match.opponent.playerName}</span>
									</a>
									<span class="block truncate text-xs text-muted-foreground">
										{deckLabel(match.opponent.leader, match.opponent.base)}
									</span>
								{:else}
									<span class="text-sm text-muted-foreground">{m.deck_run_bye()}</span>
								{/if}
							</div>

							<div class="flex shrink-0 items-center gap-2">
								<span class="text-xs text-muted-foreground tabular-nums">
									{match.wins}-{match.losses}{match.draws > 0 ? `-${match.draws}` : ''}
								</span>
								<span class="w-6 text-center text-sm font-semibold {RESULT_CLASS[match.result]}">
									{RESULT_LABEL[match.result]()}
								</span>
							</div>
						</li>
					{/each}
				</ul>
			</Card>
		{/if}

		{#if deckNote}
			<Card>
				<p class="flex items-start gap-2 text-sm text-muted-foreground">
					<Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
					<span>{deckNote}</span>
				</p>
			</Card>
		{/if}

		{#if entry.mainDeck.length > 0}
			{@render section(m.deck_main(), entry.mainDeck, entry.mainCount)}
		{/if}

		{#if entry.sideboard.length > 0}
			{@render section(m.deck_sideboard(), entry.sideboard, entry.sideboardCount)}
		{/if}
	{/if}
</div>
