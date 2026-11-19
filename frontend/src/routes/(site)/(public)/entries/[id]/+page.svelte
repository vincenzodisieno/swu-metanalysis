<script lang="ts">
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import KarabastButton from '$lib/components/decks/KarabastButton.svelte';
	import Info from '@lucide/svelte/icons/info';
	import { resolve } from '$lib/paths';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath, INCLUSION_BANDS } from '$lib/archetype';
	import { encodeListQuery } from '$shared/list_query';
	import { api } from '$lib/services/client';
	import { aspectDot, aspectSurface } from '$lib/aspects';
	import { cardArtState, type CardType } from '$lib/cards.svelte';
	import { GROUP_ORDER, compareCards, groupOf, type GroupKey } from '$lib/deck-groups';
	import AspectSpread from '$lib/components/meta/AspectSpread.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import InProgress from '$lib/components/tournaments/InProgress.svelte';
	import FormatBadge from '$lib/components/common/FormatBadge.svelte';
	import { formatDate, deckLabel } from '$lib/utils';
	import { PRICE_SOURCE_LABELS } from '$shared/prices';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import type { PageProps } from './$types';

	type Entry = Registry['entries.entries.show']['types']['response']['data'];
	type Slot = Entry['mainDeck'][number];
	type ArchetypeCards = Registry['meta.meta.deck_cards']['types']['response']['data'];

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

	/**
	 * The base this deck actually played, which is not what it is counted as.
	 *
	 * Every set prints two common bases per aspect, so the meta table reads them
	 * all as their aspect - fourteen different bases stand behind "Vigilance" in
	 * one set alone. That is right for a ranking and wrong for a list: the base a
	 * player chose is part of the deck, and from HMW on a card can ask which
	 * world it is.
	 */
	const basePrinting = $derived(entry?.baseCard?.name ?? entry?.base ?? '');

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

	/** The copies of each aspect left in the deck; see AspectSpread. */
	const spread = $derived(
		(entry?.mainDeck ?? []).map((slot) => ({
			aspects: slot.card?.aspects ?? [],
			copies: slot.quantity
		}))
	);

	/**
	 * How many of each side are worth showing.
	 *
	 * A list can hold thirty-four cards the archetype mostly leaves out - that is
	 * a real one, not a worst case - and thirty-four rows stop being a comparison
	 * and become a second decklist. The ones kept are the extremes of each side:
	 * the rarest choices and the most universal omissions, which is where the
	 * difference actually is.
	 */
	const COMPARISON_ROWS = 6;

	/**
	 * What this list does that its archetype does not, and the other way round.
	 *
	 * Fetched from the browser rather than in the load: it is the second question
	 * somebody asks of a list, never the first, and waiting for it would hold up
	 * the cards themselves. A failure costs the comparison and nothing else.
	 *
	 * Against the other lists of the same set and format, and never this one: asked
	 * with no scope, the archetype was every list it ever had, and with the list
	 * itself counted in, a card only it plays read as "3% of lists".
	 */
	let archetype = $state<ArchetypeCards | null>(null);

	$effect(() => {
		if (!entry) return;

		let current = true;
		void api
			.request('meta.meta.deck_cards', {
				query: {
					leader: entry.leader,
					base: entry.base,
					excludeEntry: entry.id,
					q: encodeListQuery({
						filters: [
							...(entry.tournament?.set
								? [{ field: 'set', operator: 'eq' as const, value: entry.tournament.set }]
								: []),
							...(entry.tournament?.format
								? [{ field: 'format', operator: 'eq' as const, value: entry.tournament.format }]
								: [])
						],
						sort: []
					})
				}
			})
			.safe()
			.then(([result, error]) => {
				if (current && !error) archetype = result.data as ArchetypeCards;
			});

		return () => {
			current = false;
		};
	});

	/**
	 * How much of the archetype runs each card, and what this list did with that.
	 *
	 * The bands are the ones the archetype page uses - under a third is a slot the
	 * archetype leaves open, four lists in five is a card it has already decided -
	 * so the two pages cannot disagree about what "usual" means.
	 */
	const comparison = $derived.by(() => {
		if (!entry || !archetype || archetype.baseline.decks === 0) return null;

		const decks = archetype.baseline.decks;
		const inclusion = new Map(
			archetype.cards.map((card) => [card.name, (card.decks / decks) * 100])
		);

		/*
		 * How many copies the archetype usually runs, which is the count most of
		 * its lists chose rather than an average: a card played as a three-of by
		 * half the lists and as a one-of by the other half averages to two, and two
		 * is what nobody plays.
		 */
		const usual = new Map(
			archetype.cards.map((card) => {
				const main = card.copies
					.filter((copy) => copy.zone === 'main')
					.sort((a, b) => b.decks - a.decks)[0];
				return [card.name, main?.quantity ?? null];
			})
		);

		const mine = new Set((entry.mainDeck ?? []).map((slot) => slot.name));
		const core = INCLUSION_BANDS[0].min;
		const common = INCLUSION_BANDS[1].min;

		const own = (entry.mainDeck ?? [])
			.map((slot) => ({
				name: cardLabel(slot),
				share: inclusion.get(slot.name) ?? 0,
				mine: null as number | null,
				theirs: null as number | null,
				type: slot.card?.type as CardType | undefined,
				art: slot.card ? { front: slot.card.frontArt, back: slot.card.backArt } : null
			}))
			.filter((row) => row.share < common)
			.sort((a, b) => a.share - b.share);

		// The archetype's report names cards without carrying their printing, so
		// these have no art of their own: CardImage looks them up by name, which is
		// what it does everywhere the caller knows nothing better.
		const missing = archetype.cards
			.filter((card) => !mine.has(card.name) && (inclusion.get(card.name) ?? 0) >= core)
			.map((card) => ({
				name: card.name,
				share: inclusion.get(card.name) ?? 0,
				mine: null as number | null,
				theirs: null as number | null,
				type: undefined as CardType | undefined,
				art: null
			}))
			.sort((a, b) => b.share - a.share);

		/*
		 * Same card, different count. It is neither a rare choice nor an absence, so
		 * it appears in neither list above - and in a winning list it is often the
		 * whole difference. Only where the archetype has actually decided the card:
		 * below a third of the lists there is no usual count to differ from.
		 */
		const copies = (entry.mainDeck ?? [])
			.map((slot) => ({
				name: cardLabel(slot),
				share: inclusion.get(slot.name) ?? 0,
				mine: slot.quantity as number | null,
				theirs: (usual.get(slot.name) ?? null) as number | null,
				type: slot.card?.type as CardType | undefined,
				art: slot.card ? { front: slot.card.frontArt, back: slot.card.backArt } : null
			}))
			.filter((row) => row.share >= common && row.theirs !== null && row.theirs !== row.mine)
			.sort((a, b) => b.share - a.share);

		return { decks, own, missing, copies };
	});

	/** How many of the archetype's lists keep each card in the sideboard. */
	const sideShare = $derived.by(() => {
		const decks = archetype?.baseline.decks ?? 0;
		if (!archetype || decks === 0) return null;

		return new Map(
			archetype.cards
				.map((card) => {
					const side = card.zones.find((zone) => zone.zone === 'side');
					return side ? ([card.name, (side.decks / decks) * 100] as const) : null;
				})
				.filter((row): row is readonly [string, number] => row !== null)
		);
	});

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

{#snippet cardRow(slot: Slot, share: number | null)}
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
			 stays on the tooltip: it is what tells you why a row is unresolved.
			 A resolved row is a link to the card: what it does, what it costs and
			 which decks run it are the three questions a list raises, and until
			 there was a page for them a decklist was a dead end. -->
		{#if slot.card}
			<a
				href={resolve('/(site)/(public)/cards/[id]', { id: String(slot.card.id) })}
				class="min-w-0 flex-1 truncate text-sm hover:underline"
				title={slot.name}
			>
				<CardName
					name={cardLabel(slot)}
					type={slot.card.type as CardType | undefined}
					art={{ front: slot.card.frontArt, back: slot.card.backArt }}
				/>
			</a>
		{:else}
			<span class="min-w-0 flex-1 truncate text-sm" title={slot.name}>{cardLabel(slot)}</span>
		{/if}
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
		<!-- Only in the sideboard, and only once the archetype's report has arrived:
			 how many of its lists keep this card there. A sideboard read without it is
			 a list of cards; read with it, it is which answers this player expected to
			 need and which they went looking for alone. -->
		{#if share !== null}
			<span class="w-24 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
				{m.deck_side_share({ percent: Math.round(share) })}
			</span>
		{/if}
	</li>
{/snippet}

{#snippet section(
	title: string,
	entries: Slot[],
	total: number,
	shares: Map<string, number> | null
)}
	<div class="flex flex-col gap-3">
		<div class="flex items-baseline justify-between">
			<h2 class="text-lg font-semibold">{title}</h2>
			<span class="text-sm text-muted-foreground tabular-nums">
				{m.deck_cards_count({ count: total })}
			</span>
		</div>
		{#if shares}
			<p class="text-xs text-muted-foreground">{m.deck_side_note()}</p>
		{/if}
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
							{@render cardRow(entry, shares?.get(entry.name) ?? null)}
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
				{#if entry.tournament.finished}
					<span class="text-muted-foreground tabular-nums">
						{entry.rank ?? '—'}/{entry.tournament.players}
					</span>
				{:else}
					<InProgress />
				{/if}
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
						 The printing is named here, with the archetype under it: which base a
						 deck actually played is a property of that deck, and the archetype is
						 what it is counted as. A base that resolved to no printing has only
						 the archetype, and CardImage falls back to a tile tinted with the
						 aspect. -->
					<div class="flex min-w-0 items-center gap-3">
						<CardImage
							name={basePrinting}
							type="Base"
							art={entry.baseCard
								? { front: entry.baseCard.frontArt, back: entry.baseCard.backArt }
								: null}
							label={entry.base}
							class="h-28 w-42 shrink-0"
							tint={aspectSurface(entry.aspect)}
						/>
						<div class="flex min-w-0 flex-col">
							<span class="text-xs text-muted-foreground">{m.deck_base()}</span>
							<span class="flex min-w-0 items-center gap-1.5 font-semibold">
								<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(entry.aspect)}"></span>
								<span class="truncate" title={basePrinting}>{basePrinting}</span>
							</span>
							{#if basePrinting !== entry.base}
								<span class="truncate text-xs text-muted-foreground" title={entry.base}>
									{m.deck_base_counted_as({ archetype: entry.base })}
								</span>
							{/if}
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
						<!-- melee is one of the sites Karabast reads a link from, so the
							 published list is what it gets: the same cards the player
							 registered, not our reading of them. -->
						<KarabastButton payload={entry.decklistUrl} />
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

		<!-- Two answers a reader wants before reading fifty card names: which aspect
			 to name when a card is taken from this deck, and what this list does that
			 its archetype does not.
			 Stacked, not side by side: the spread is five rows and the comparison is
			 three lists, so in two columns of equal height the spread sat above eight
			 hundred pixels of nothing. Each takes the width it can use - the bars
			 want width, the three lists become three columns. -->
		{#if spread.length > 0}
			<Card><AspectSpread items={spread} /></Card>
		{/if}

		{#if archetype && archetype.baseline.decks === 0 && entry.mainDeck.length > 0}
			<!-- The only list of its archetype in this set: there is nothing to hold it
				 against, and saying so beats a comparison with itself. -->
			<Card>
				<div class="flex flex-col gap-1">
					<h2 class="text-sm font-medium">{m.deck_vs_title()}</h2>
					<p class="text-sm text-muted-foreground">
						{m.deck_vs_alone({ set: entry.tournament?.set ?? '' })}
					</p>
				</div>
			</Card>
		{:else if comparison}
			<Card>
				<div class="flex flex-col gap-3">
					<div class="flex flex-wrap items-baseline justify-between gap-2">
						<h2 class="text-sm font-medium">{m.deck_vs_title()}</h2>
						<span class="text-xs text-muted-foreground">
							{entry.tournament?.set
								? m.deck_vs_scope_set({
										decks: comparison.decks,
										set: entry.tournament.set,
										format: entry.tournament.format ?? ''
									})
								: m.deck_vs_scope({ decks: comparison.decks })}
						</span>
					</div>

					{#if comparison.own.length === 0 && comparison.missing.length === 0 && comparison.copies.length === 0}
						<p class="text-sm text-muted-foreground">{m.deck_vs_none()}</p>
					{:else}
						<!-- The three lists as three columns where there is room: they are
									 read against each other, not one after the other, and stacked
									 they ran past the fold on their own. -->
						<div class="grid gap-x-6 gap-y-4 lg:grid-cols-3">
							{#each [{ id: 'own', rows: comparison.own, label: m.deck_vs_own(), hint: m.deck_vs_own_hint() }, { id: 'copies', rows: comparison.copies, label: m.deck_vs_copies(), hint: m.deck_vs_copies_hint() }, { id: 'missing', rows: comparison.missing, label: m.deck_vs_missing(), hint: m.deck_vs_missing_hint() }] as group (group.id)}
								{#if group.rows.length > 0}
									<div class="flex flex-col gap-1">
										<span class="text-xs font-medium">{group.label}</span>
										<span class="text-xs text-muted-foreground">{group.hint}</span>
										<ul class="flex flex-col divide-y divide-border/60">
											{#each group.rows.slice(0, COMPARISON_ROWS) as row (row.name)}
												<li class="flex items-center justify-between gap-3 py-1 text-sm">
													<span class="flex min-w-0 items-center gap-2">
														<CardImage
															name={row.name}
															type={row.type}
															art={row.art}
															class="h-12 w-9 shrink-0 bg-muted"
														/>
														<CardName name={row.name} type={row.type} art={row.art} />
													</span>
													<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
														{#if row.mine !== null && row.theirs !== null}
															{m.deck_vs_copies_value({ mine: row.mine, theirs: row.theirs })}
														{:else}
															{row.share === 0
																? m.deck_vs_only_this()
																: m.deck_vs_inclusion({ percent: Math.round(row.share) })}
														{/if}
													</span>
												</li>
											{/each}
											{#if group.rows.length > COMPARISON_ROWS}
												<li class="py-1 text-xs text-muted-foreground">
													{m.deck_vs_more({ count: group.rows.length - COMPARISON_ROWS })}
												</li>
											{/if}
										</ul>
									</div>
								{/if}
							{/each}
						</div>
					{/if}
				</div>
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
			{@render section(m.deck_main(), entry.mainDeck, entry.mainCount, null)}
		{/if}

		{#if entry.sideboard.length > 0}
			{@render section(m.deck_sideboard(), entry.sideboard, entry.sideboardCount, sideShare)}
		{/if}
	{/if}
</div>
