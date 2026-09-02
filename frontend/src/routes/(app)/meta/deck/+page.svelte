<script lang="ts">
	import { deckLabel } from '$lib/utils';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot, aspectSurface } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import { confidenceFloor } from '$lib/confidence';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { fitViewport } from '$lib/viewport.svelte';
	import type { Registry } from '$api-registry/schema';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';

	type Report = Registry['meta.meta.deck_cards']['types']['response']['data'];
	type CardRow = Report['cards'][number];
	type Copy = CardRow['copies'][number];
	type Matchup = Registry['meta.meta.deck_matchups']['types']['response']['data'][number];

	/** Same band as the meta table: two points either side counts as level. */
	const EDGE = 2;

	const leader = $derived(page.url.searchParams.get('leader') ?? '');
	const base = $derived(page.url.searchParams.get('base') ?? '');

	let report = $state<Report | null>(null);
	let loading = $state(true);
	let loadError = $state(false);
	let matchups = $state<Matchup[]>([]);
	let matchupsError = $state(false);

	/**
	 * The one archetype the card table is restricted to playing against, or null
	 * for the whole field.
	 *
	 * The question this answers is not "is this card good" but "is this card good
	 * *here*" - a sideboard three-of that reads as dead weight over the field is
	 * often the reason the deck beats one specific opponent, and averaged across
	 * every matchup that never shows.
	 */
	let versus = $state<{ leader: string; base: string } | null>(null);

	/**
	 * The matchups open closed.
	 *
	 * This page is reached to answer "what should I be running", and the answer
	 * is the card table. The full matchup list is twenty-odd rows of the same
	 * thing the matrix already says, and putting it first pushed the decklist
	 * below the fold on every screen - so it stays, because the matrix is hard
	 * to read a single deck out of, but it stays underneath and folded, with
	 * the handful of rows worth acting on shown above the fold.
	 */
	let matchupsOpen = $state(false);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters = $derived(deckFilters(query));

	/**
	 * Landing on another archetype would otherwise keep a filter naming an
	 * opponent the new deck may never have faced.
	 *
	 * Compared against the last one rather than cleared on every run: the effect
	 * re-runs whenever anything it reads changes, and clearing unconditionally
	 * would undo the reader's own choice the moment they made it.
	 */
	let lastArchetype = '';
	$effect(() => {
		const archetype = `${leader}||${base}`;
		untrack(() => {
			if (archetype === lastArchetype) return;
			lastArchetype = archetype;
			versus = null;
		});
	});

	$effect(() => {
		cardArtState.load();
		if (!leader || !base) {
			loading = false;
			loadError = true;
			return;
		}
		if (!ready) return;

		loading = true;
		api
			.request('meta.meta.deck_cards', {
				query: {
					leader,
					base,
					q: query.param,
					...(versus ? { oppLeader: versus.leader, oppBase: versus.base } : {})
				}
			})
			.safe()
			.then(([result, error]) => {
				loading = false;
				if (error) {
					loadError = true;
					return;
				}
				report = result.data;
			});
	});

	$effect(() => {
		if (!leader || !base || !ready) return;

		api
			.request('meta.meta.deck_matchups', { query: { leader, base, q: query.param } })
			.safe()
			.then(([result, error]) => {
				matchupsError = !!error;
				matchups = error ? [] : result.data;
			});
	});

	const played = $derived(matchups.filter((row) => !(row.leader === leader && row.base === base)));

	/** Read off this deck's own matchups; see confidenceFloor. */
	const minMatchupMatches = $derived(
		confidenceFloor(
			played.map((row) => row.matches),
			3
		)
	);

	/**
	 * Read matchups, then thin ones - not one list sorted by win rate.
	 *
	 * A single 2-0 against a fringe deck is a 100% matchup, and sorted purely by
	 * rate it would sit above every matchup the reader can act on. The mirror is
	 * dropped: it is 50% by construction and says nothing about the deck.
	 */
	const rankedMatchups = $derived(
		[...played].sort((a, b) => {
			const aThin = a.matches < minMatchupMatches;
			const bThin = b.matches < minMatchupMatches;
			if (aThin !== bThin) return aThin ? 1 : -1;
			return aThin ? b.matches - a.matches : b.winPercentage - a.winPercentage;
		})
	);

	/** The rows worth acting on, at both ends, and only where they differ. */
	const solid = $derived(rankedMatchups.filter((row) => row.matches >= minMatchupMatches));
	const bestMatchups = $derived(solid.slice(0, 3));
	// Never the rows already listed as the best ones: with five readable
	// matchups the two lists would otherwise print the same deck twice.
	const worstMatchups = $derived(
		solid.slice(Math.max(bestMatchups.length, solid.length - 3)).reverse()
	);

	function matchupClass(row: Matchup): string {
		if (row.matches < minMatchupMatches) return 'text-muted-foreground';
		if (row.winPercentage >= 55) return 'text-success font-medium';
		if (row.winPercentage <= 45) return 'text-destructive font-medium';
		return 'text-foreground';
	}

	/** Same rule, read off the archetype's own decks rather than a flat number. */
	const minDecksForColour = $derived(confidenceFloor([report?.baseline.decks ?? 0], 3));

	/**
	 * Whether the restricted report holds enough to colour at all.
	 *
	 * One matchup is a slice of a slice: an archetype with 400 games over the
	 * field can have 30 against one opponent, and split by card and copy count
	 * that is a handful each. Below the floor the table still renders - the
	 * counts are the answer, and hiding them would hide that the answer is "not
	 * enough data" - but nothing in it is painted as good or bad.
	 */
	const thin = $derived(!!versus && (report?.baseline.games ?? 0) < 30);

	type Opponent = { id: string; leader: string; base: string };

	/** Wherever an archetype is named, it is a way into the page that ranks it. */
	function archetypeHref(deck: { leader: string; base: string }): string {
		const params = new URLSearchParams({ leader: deck.leader, base: deck.base });
		return `${resolve('/meta/deck')}?${params}`;
	}

	const opponentOf = (row: Matchup): Opponent => ({
		id: `${row.leader}||${row.base}`,
		leader: row.leader,
		base: row.base
	});

	/**
	 * Searched over the matchups this page already holds rather than against the
	 * API.
	 *
	 * Not the usual reason for a local list - it is that the right options are
	 * exactly the archetypes this deck has actually faced. Asking the server for
	 * every archetype on record would offer opponents with no matches behind
	 * them, and picking one would answer an empty table. What is offered here
	 * always has something to say.
	 */
	async function searchOpponents(search: string): Promise<Opponent[]> {
		const needle = search.trim().toLowerCase();
		return played
			.filter(
				(row) =>
					!needle ||
					row.leader.toLowerCase().includes(needle) ||
					row.base.toLowerCase().includes(needle)
			)
			.slice(0, 20)
			.map(opponentOf);
	}

	const picked = $derived(versus ? [{ id: `${versus.leader}||${versus.base}`, ...versus }] : []);

	function pick(chosen: Opponent[]) {
		const one = chosen.at(-1);
		versus = one ? { leader: one.leader, base: one.base } : null;
	}

	/** Only render columns the data actually uses - SWU allows three copies. */
	const quantities = $derived.by(() => {
		const seen: number[] = [];
		for (const card of report?.cards ?? []) {
			for (const copy of card.copies) {
				if (!seen.includes(copy.quantity)) seen.push(copy.quantity);
			}
		}
		return seen.sort((a, b) => a - b);
	});

	/** "1 deck" reads as a warning; "1 decks" reads as a typo. */
	function decksLabel(decks: number): string {
		return decks === 1 ? m.cards_decks_one({ decks }) : m.cards_decks_other({ decks });
	}

	function matchesLabel(matches: number): string {
		return matches === 1 ? m.cards_matches_one({ matches }) : m.cards_matches_other({ matches });
	}

	function find(card: CardRow, zone: 'main' | 'side', quantity: number): Copy | undefined {
		return card.copies.find((c) => c.zone === zone && c.quantity === quantity);
	}

	function cellClass(split: { decks: number; winPercentage: number }): string {
		if (thin || split.decks < minDecksForColour) return 'text-muted-foreground';
		const baseline = report?.baseline.winPercentage ?? 50;
		if (split.winPercentage >= baseline + EDGE) return 'text-success font-medium';
		if (split.winPercentage <= baseline - EDGE) return 'text-destructive font-medium';
		return 'text-foreground';
	}
</script>

{#snippet split(entry: { decks: number; matches: number; winPercentage: number } | null)}
	{#if entry}
		<div
			class="flex flex-col items-end leading-tight"
			title={m.cards_cell_detail({
				winPercentage: entry.winPercentage.toFixed(1),
				matches: entry.matches,
				decks: entry.decks
			})}
		>
			<span class="tabular-nums {cellClass(entry)}">{entry.winPercentage.toFixed(1)}%</span>
			<span class="text-xs text-muted-foreground tabular-nums">
				{decksLabel(entry.decks)}
			</span>
		</div>
	{:else}
		<span class="text-muted-foreground">&mdash;</span>
	{/if}
{/snippet}

{#snippet cell(card: CardRow, zone: 'main' | 'side', quantity: number)}
	<td class="border-l border-border/50 px-2 py-2 text-right">
		{@render split(find(card, zone, quantity) ?? null)}
	</td>
{/snippet}

<!-- Ogni archetipo nominato è una via verso la pagina che lo classifica: da qui
	 si guarda un avversario e la domanda dopo è sempre "e lui cosa gioca". -->
{#snippet matchupName(row: Matchup, imageClass: string)}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- archetypeHref risolve la rotta e ci appende la coppia -->
	<a href={archetypeHref(row)} class="flex min-w-0 items-center gap-2 hover:underline">
		<CardImage name={row.leader} type="Leader" class="{imageClass} shrink-0 bg-muted" />
		<div class="flex min-w-0 flex-col leading-tight">
			<span class="block truncate" title={row.leader}>{row.leader}</span>
			<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
				<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(row.aspect)}"></span>
				<span class="truncate" title={row.base}>{row.base}</span>
			</span>
		</div>
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/snippet}

{#snippet matchupSummary(title: string, rows: Matchup[])}
	<div class="flex min-w-0 flex-col gap-2">
		<span class="text-xs font-medium text-muted-foreground">{title}</span>
		{#each rows as row (`${row.leader}||${row.base}`)}
			<div class="flex min-w-0 items-center justify-between gap-3">
				{@render matchupName(row, 'h-9 w-13')}
				<span class="shrink-0 text-sm tabular-nums {matchupClass(row)}">
					{row.winPercentage.toFixed(1)}%
				</span>
			</div>
		{/each}
	</div>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle title={m.cards_title()} back={resolve('/meta')} backLabel={m.cards_back()} />

	<!-- The same bar as the meta table this page is reached from, cut included:
		 the reason to open one archetype's card list is usually to ask what the
		 decks that finished well were running, and without the cut the answer is
		 averaged with every list that went 1-4. -->
	<FilterBar {filters} {query} />

	<Card>
		{#if loadError}
			<p class="text-sm text-destructive">{m.common_error_loading()}</p>
		{:else if loading}
			<div class="flex flex-wrap items-center justify-between gap-4">
				<div class="flex items-center gap-3">
					<Skeleton class="h-28 w-42 shrink-0" rounded="md" />
					<Skeleton class="hidden h-28 w-42 shrink-0 sm:block" rounded="md" />
					<div class="flex flex-col gap-2">
						<Skeleton class="h-4 w-40" />
						<Skeleton class="h-3 w-28" />
					</div>
				</div>
				<div class="flex flex-col items-end gap-2">
					<Skeleton class="h-2.5 w-24" />
					<Skeleton class="h-6 w-16" />
				</div>
			</div>
		{:else if report}
			<div class="flex flex-wrap items-center justify-between gap-4">
				<!-- min-w-0 on the group, not just on the text column inside it: as a flex
					 item this div defaults to min-width:auto, so it holds the leader's full
					 name width and the truncate below it never gets to act. -->
				<div class="flex min-w-0 items-center gap-3">
					<CardImage name={report.leader} type="Leader" class="h-28 w-42 shrink-0 bg-muted" />
					<!-- Both halves of the archetype in art, not just the leader: the page
						 is about one leader/base pair, and the pair is what the reader has
						 to recognise. -->
					<CardImage
						name={report.base}
						type="Base"
						class="hidden h-28 w-42 shrink-0 sm:flex"
						tint={aspectSurface(report.aspect)}
					/>
					<div class="flex min-w-0 flex-col">
						<span class="truncate font-semibold" title={report.leader}>{report.leader}</span>
						<span class="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
							<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(report.aspect)}"></span>
							<span class="truncate">{report.base}</span>
						</span>
					</div>
				</div>
				<div class="flex flex-col items-end">
					<span class="text-xs text-muted-foreground">
						{versus ? m.cards_baseline_versus({ deck: versus.leader }) : m.cards_baseline()}
					</span>
					<span class="text-xl font-semibold tabular-nums">
						{report.baseline.winPercentage.toFixed(1)}%
					</span>
					<span class="text-xs text-muted-foreground tabular-nums">
						{decksLabel(report.baseline.decks)} · {matchesLabel(report.baseline.matches)}
					</span>
				</div>
			</div>
		{/if}
	</Card>

	<!-- Beside the filter bar, above the numbers it changes - not down beside the
		 matchup list, which is below the table and out of sight from it. A filter
		 set somewhere the reader cannot see from where they are reading is a filter
		 they forget is on. -->
	{#if played.length > 0}
		<div class="flex w-full max-w-md flex-col gap-2">
			<Autocomplete
				label={m.cards_versus_label()}
				hint={m.cards_versus_hint()}
				placeholder={m.filters_search()}
				single
				selected={picked}
				fetcher={searchOpponents}
				getId={(row: Opponent) => row.id}
				getLabel={(row: Opponent) => deckLabel(row.leader, row.base)}
				onchange={pick}
			/>
			{#if thin}
				<!-- Stated rather than implied by grey numbers: one matchup is a slice
					 of a slice, and a reader who has just narrowed to it is the one most
					 likely to over-read what comes back. -->
				<p class="text-sm text-warning">
					{m.cards_versus_thin({ games: report?.baseline.games ?? 0 })}
				</p>
			{/if}
		</div>
	{/if}

	{#if report && report.cards.length > 0}
		<p class="text-sm text-muted-foreground">
			{versus ? m.cards_hint_versus() : m.cards_hint()}
		</p>

		<!-- Capped and scrolled rather than run out down the page: a decklist is
			 sixty-odd rows, and a reader at the bottom of one has no headings left
			 to tell the main columns from the side ones. -->
		<!-- The cap is measured rather than written down: on a phone the header
			 above this table is a card of art and a filter bar taller than the
			 constant ever allowed for, and the matchup card below it is another.
			 See fitViewport. -->
		<div
			class="scrollbar-visible overflow-auto rounded-lg border border-border"
			use:fitViewport={{ min: 320 }}
		>
			<!-- Separate borders, and every rule drawn by a cell: with the collapsed
				 borders the rest of the app uses, Chromium leaves a hairline between the
				 two rows of a sticky head that the scrolling rows show through. Row
				 groups paint no borders in this model, so the head's own rule and the
				 row rules move onto the cells. -->
			<table class="w-full border-separate border-spacing-0 text-left text-base">
				<thead class="sticky top-0 z-10 bg-muted text-muted-foreground [&_th]:bg-muted">
					<!-- A rule under the zone row: without it "Main" and "Side" sit
						 directly on top of the 1/2/3 counts and read as one heading
						 stack rather than as a heading and its sub-headings. -->
					<tr class="[&>th]:border-b [&>th]:border-border/60">
						<th class="px-3 py-3 font-medium sm:px-4">{m.cards_column_card()}</th>
						<!-- The decks that left the card out, which is the only group that
							 answers "is this card doing anything" - a card every list runs
							 otherwise has nothing but the archetype average to beat, and it
							 is part of that average. -->
						<!-- Spanning both head rows, so its bottom edge is the head's own
							 rule rather than the lighter one between the two rows. -->
						<th
							class="border-b border-l border-border px-2 py-2 text-right font-medium"
							rowspan="2"
						>
							{m.cards_without()}
						</th>
						<th
							class="border-l border-border px-2 py-2 text-center font-medium"
							colspan={quantities.length}
						>
							{m.cards_main()}
						</th>
						<th
							class="border-l border-border px-2 py-2 text-center font-medium"
							colspan={quantities.length}
						>
							{m.cards_side()}
						</th>
					</tr>
					<tr class="[&>th]:border-b [&>th]:border-b-border">
						<!-- Naming this row is what makes the bare 1/2/3 above the columns
							 read as copies of the card rather than as some other count. -->
						<th class="px-3 py-1.5 text-xs font-medium sm:px-4">{m.cards_copies()}</th>
						<!-- Every column carries a rule; the one starting each zone is the
							 full-strength one, so main and side stay visually separate. -->
						{#each quantities as quantity, i (`main-${quantity}`)}
							<th
								class="border-l px-2 py-1.5 text-right text-xs font-medium {i === 0
									? 'border-border'
									: 'border-border/50'}"
							>
								{quantity}
							</th>
						{/each}
						{#each quantities as quantity, i (`side-${quantity}`)}
							<th
								class="border-l px-2 py-1.5 text-right text-xs font-medium {i === 0
									? 'border-border'
									: 'border-border/50'}"
							>
								{quantity}
							</th>
						{/each}
					</tr>
				</thead>
				<tbody class="[&>tr+tr>td]:border-t [&>tr+tr>td]:border-t-border">
					{#each report.cards as card (card.name)}
						<tr class="hover:bg-accent/50">
							<td class="px-3 py-2 sm:px-4">
								<div class="flex items-center gap-2.5">
									<CardImage name={card.name} class="h-18 w-13 shrink-0 bg-muted" />
									<div class="flex min-w-0 flex-col leading-tight">
										<span class="block max-w-48 truncate" title={card.name}>{card.name}</span>
										<span class="text-xs text-muted-foreground">
											{decksLabel(card.decks)}
										</span>
									</div>
								</div>
							</td>
							<td class="border-l border-border px-2 py-2 text-right">
								{@render split(card.without)}
							</td>
							{#each quantities as quantity (`m${quantity}`)}
								{@render cell(card, 'main', quantity)}
							{/each}
							{#each quantities as quantity (`s${quantity}`)}
								{@render cell(card, 'side', quantity)}
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else if report}
		<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
	{/if}

	<!-- One row of the matchup matrix, for the reader who has already chosen the
		 deck the row is about: they came here asking what beats it, and the grid
		 makes them find their own deck in it first. -->
	{#if matchupsError}
		<Card><p class="text-sm text-destructive">{m.common_error_loading()}</p></Card>
	{:else if rankedMatchups.length > 0}
		<Card>
			<div class="flex flex-col gap-4">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h2 class="font-semibold">{m.deck_matchups_title()}</h2>
					<span class="text-xs text-muted-foreground">
						{m.deck_matchups_hint({ matches: minMatchupMatches })}
					</span>
				</div>

				{#if bestMatchups.length > 0}
					<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
						{@render matchupSummary(m.deck_matchups_best(), bestMatchups)}
						{@render matchupSummary(m.deck_matchups_worst(), worstMatchups)}
					</div>
				{/if}

				<div>
					<Button variant="outline" size="sm" onclick={() => (matchupsOpen = !matchupsOpen)}>
						{#snippet leadingIcon()}
							{#if matchupsOpen}
								<ChevronDown class="size-4" aria-hidden="true" />
							{:else}
								<ChevronRight class="size-4" aria-hidden="true" />
							{/if}
						{/snippet}
						{matchupsOpen
							? m.deck_matchups_hide()
							: m.deck_matchups_show({ count: rankedMatchups.length })}
					</Button>
				</div>

				{#if matchupsOpen}
					<div class="scrollbar-visible max-h-128 overflow-auto">
						<!-- Separate borders and cell-drawn rules, for the same reason as the
							 card table above. -->
						<table class="w-full border-separate border-spacing-0 text-left text-base">
							<thead
								class="sticky top-0 z-10 bg-muted text-muted-foreground [&_th]:bg-muted [&>tr>th]:border-b [&>tr>th]:border-border"
							>
								<tr>
									<th class="py-2 pr-2 font-medium sm:pr-4">{m.matchups_deck()}</th>
									<th class="py-2 pr-2 font-medium whitespace-nowrap sm:pr-4">
										{m.meta_win_rate()}
									</th>
									<th class="py-2 font-medium whitespace-nowrap">{m.players_record()}</th>
								</tr>
							</thead>
							<tbody class="[&>tr+tr>td]:border-t [&>tr+tr>td]:border-t-border">
								{#each rankedMatchups as row (`${row.leader}||${row.base}`)}
									<tr>
										<td class="min-w-0 py-2 pr-2 sm:pr-4">
											{@render matchupName(row, 'h-10 w-14')}
										</td>
										<td class="py-2 pr-2 tabular-nums sm:pr-4 {matchupClass(row)}">
											{row.winPercentage.toFixed(1)}%
										</td>
										<td class="py-2 whitespace-nowrap tabular-nums">
											<span class="text-success">{row.wins}</span><span
												class="text-muted-foreground">-</span
											><span class="text-destructive">{row.losses}</span><span
												class="text-muted-foreground">-{row.draws}</span
											>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		</Card>
	{/if}
</div>
