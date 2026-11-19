<script lang="ts">
	import CsvButton from '$lib/components/common/CsvButton.svelte';
	import type { CsvColumn } from '$lib/csv';
	import { resolve } from '$lib/paths';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { m } from '$lib/paraglide/messages';
	import { aspectDot } from '$lib/aspects';
	import { SIGNATURE_LIFT, SIGNATURE_MIN_INCLUSION } from '$shared/meta';
	import {
		BAND_CLASS as WIN_BAND_CLASS,
		BAND_LABEL as WIN_BAND_LABEL,
		formatInterval
	} from '$lib/bands';
	import { cardArtState } from '$lib/cards.svelte';
	import { bandOf, INCLUSION_BANDS, slug, type BandId } from '$lib/archetype';
	import { confidenceFloor, WEAK_CLASS } from '$lib/confidence';
	import { deckLabel, formatDate } from '$lib/utils';
	import { fitViewport } from '$lib/viewport.svelte';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import BiasNotice from '$lib/components/common/BiasNotice.svelte';
	import AspectSpread from '$lib/components/meta/AspectSpread.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import Explain from '$lib/components/common/Explain.svelte';
	import MethodLinks from '$lib/components/common/MethodLinks.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CardName from '$lib/components/common/CardName.svelte';
	import CountryFlag from '$lib/components/common/CountryFlag.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import TimeWindows from '$lib/components/common/TimeWindows.svelte';
	import { tournamentFilters, createScopedListQuery } from '$lib/facets.svelte';
	import { decodeListQuery, encodeListQuery, LIST_QUERY_PARAM } from '$shared/list_query';
	import { createSettled } from '$lib/deferred.svelte';
	import type { ArchetypeExtra } from './+page.server';
	import DeckSuggestion from '$lib/components/decks/DeckSuggestion.svelte';
	import CollectionCoverage from '$lib/components/decks/CollectionCoverage.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const deck = $derived(data.deck);
	const title = $derived(deckLabel(deck.leader, deck.base));

	$effect(() => {
		cardArtState.load();
	});

	/*
	 * The same scope as every other data page, and the same stored one: an
	 * archetype read over a set nobody is playing is the wrong answer here for
	 * exactly the reason it is wrong on the table this page is opened from.
	 */
	const scoped = createScopedListQuery();
	const query = scoped.query;

	/**
	 * The tournament filters, without the cut.
	 *
	 * The cut is on this page already, as the three buttons over the card tables,
	 * and they are not the same control twice: the buttons narrow which lists the
	 * cards are counted over and leave the figures at the top standing over all of
	 * them, while the filter narrowed the whole page. Two controls with one name
	 * and two meanings is worse than either.
	 */
	const filters = $derived(tournamentFilters(query));

	/**
	 * Every figure on this page is computed by the server, so a filter has to
	 * reach it: the tables are cross-sections of the archive, not a list the
	 * browser can re-sort. A navigation rather than a fetch, and a replacing one,
	 * so the back button leaves the page instead of walking the reader back
	 * through each filter they moved.
	 */
	$effect(() => {
		const param = query.param;
		if (!scoped.ready || param === data.scopeQ) return;

		const next = new URL(page.url);
		next.searchParams.set(LIST_QUERY_PARAM, param);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the page's own address with one search param changed, not a route to resolve
		goto(next, { replaceState: true, noScroll: true, keepFocus: true });
	});

	/*
	 * Which lists the cards are read over, and against whom: both live in the
	 * address, because both change every number in the two tables below and an
	 * answer nobody can send to somebody else is half an answer.
	 */
	const POPULATIONS = [
		{ id: 'all', label: m.archetype_among_all() },
		{ id: 'top8', label: m.archetype_among_top8() },
		{ id: 'winners', label: m.archetype_among_winners() }
	];

	/** The population, as the cut it actually is; see the load's POPULATIONS. */
	const populationCut = $derived(
		data.population === 'top8' ? 8 : data.population === 'winners' ? 1 : null
	);

	/**
	 * The same page under a different question, which is not a page to come back
	 * to.
	 *
	 * These are real links - shareable, openable in a tab, readable by a crawler -
	 * but following one pushed a history entry, so "back to the standings", which
	 * goes back when there is an entry below, walked the reader through every
	 * population they had tried instead of leaving the page. The filter bar has
	 * always replaced rather than pushed for the same reason; this is the rest of
	 * that rule.
	 */
	function replaceWith(event: MouseEvent, href: string) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
			return;
		}
		event.preventDefault();
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- this page's own address with one search param changed
		goto(href, { replaceState: true, noScroll: true, keepFocus: true });
	}

	function withParam(key: string, value: string | null): string {
		const next = new URL(page.url);
		if (value === null) next.searchParams.delete(key);
		else next.searchParams.set(key, value);
		return `${next.pathname}${next.search}`;
	}

	/*
	 * The body of the page, which the load may have handed over unresolved on a
	 * client-side navigation. See createSettled.
	 */
	const body = createSettled(() => data.extra, {
		cards: null,
		matchups: null,
		lists: null,
		pilots: null,
		listsCapped: false,
		movement: null,
		suggestion: null
	} as ArchetypeExtra);

	/**
	 * Entries of this archetype with no list to open: never published, or one
	 * melee marks Not Valid, whose cards are dropped on import. They count in the
	 * meta share - somebody did bring the deck - and nowhere a card is counted,
	 * so the share says one number and this section another. Said here, where
	 * the gap shows. Only when the sample is whole: a capped one is short by
	 * design and says nothing about what is missing.
	 */
	const unreadable = $derived(
		body.current.lists && !body.current.listsCapped
			? Math.max(0, deck.entries - body.current.lists.length)
			: 0
	);

	const report = $derived(body.current.cards);

	/**
	 * The aspects of the archetype's typical list, not of every list added up.
	 *
	 * Each card is worth the copies an average list of this archetype runs of it:
	 * the copies in a bucket times the lists in that bucket, over the lists the
	 * report rests on. Summed raw instead, an archetype with a thousand lists and
	 * one with ten would produce numbers that cannot be read the same way - and
	 * the question being asked is about one deck, the one across the table.
	 *
	 * Main deck only: a sideboard is not in the deck while the game is played.
	 */
	const spread = $derived.by(() => {
		const decks = report?.baseline.decks ?? 0;
		if (!report || decks === 0) return [];

		return report.cards.map((card) => ({
			aspects: card.aspects,
			copies:
				card.copies
					.filter((copy) => copy.zone === 'main')
					.reduce((sum, copy) => sum + copy.quantity * copy.decks, 0) / decks
		}));
	});
	const baseline = $derived(report?.baseline ?? null);
	const lists = $derived(baseline?.decks ?? 0);

	type Report = NonNullable<ArchetypeExtra['cards']>;

	/**
	 * The card tables as a file, one row per card and zone, with the group that
	 * leaves it out beside it - the comparison every cell on the page is read
	 * against.
	 */
	type CardCsvRow = { name: string; split: Report['cards'][number]['zones'][number] };
	const cardCsvRows = $derived(
		(body.current.cards?.cards ?? []).flatMap((card) =>
			card.zones.map((split) => ({ name: card.name, split }))
		)
	);
	const CARD_CSV: CsvColumn<CardCsvRow>[] = [
		{ label: m.csv_card(), value: (row) => row.name },
		{ label: m.csv_zone(), value: (row) => row.split.zone },
		{
			label: m.csv_inclusion(),
			value: (row) =>
				body.current.cards?.baseline.decks
					? (row.split.decks / body.current.cards.baseline.decks) * 100
					: null
		},
		{
			label: m.csv_lift(),
			value: (row) =>
				row.split.zone === 'main'
					? (body.current.cards?.cards.find((card) => card.name === row.name)?.lift ?? null)
					: null
		},
		{ label: m.csv_decks(), value: (row) => row.split.decks },
		{ label: m.csv_matches(), value: (row) => row.split.matches },
		{ label: m.csv_games(), value: (row) => row.split.games },
		{ label: m.csv_win(), value: (row) => row.split.winPercentage },
		{ label: m.csv_without_win(), value: (row) => row.split.without?.winPercentage ?? null }
	];
	type CardRow = Report['cards'][number];

	/** See SIGNATURE_LIFT: what sets the deck apart from its colours. */
	const isSignature = (card: CardRow) =>
		card.lift !== null &&
		card.lift >= SIGNATURE_LIFT &&
		inclusionOf(card, 'main') >= SIGNATURE_MIN_INCLUSION;
	type Matchup = NonNullable<ArchetypeExtra['matchups']>[number];

	/**
	 * The card as it is used in one zone: the lists that run it there, and the
	 * lists that do not.
	 *
	 * Everything on a zone's table is read off this rather than off the card as a
	 * whole. `card.decks` counts a list running it anywhere, so a main deck staple
	 * with a single sideboard copy read as 100% under the sideboard heading, and
	 * its difference compared the lists running it in any zone against the handful
	 * running it in none - which answers a question the sideboard table is not
	 * asking.
	 */
	const zoneOf = (card: CardRow, zone: 'main' | 'side') =>
		card.zones.find((split) => split.zone === zone) ?? null;

	/**
	 * Over the baseline's decks rather than over the archetype's entries: the
	 * baseline counts the lists these numbers were actually computed from, and
	 * the two differ whenever a registered list played no counted match.
	 */
	const decksIn = (card: CardRow, zone: 'main' | 'side') => zoneOf(card, zone)?.decks ?? 0;

	const inclusionOf = (card: CardRow, zone: 'main' | 'side') =>
		lists > 0 ? (decksIn(card, zone) / lists) * 100 : 0;

	/**
	 * How much evidence each side of the comparison needs before it is shown.
	 *
	 * Both sides, which is the whole point: a card in one list out of a hundred
	 * and fifty has an enormous "without" group and a dozen games of its own, and
	 * flooring only the group that is obviously large lets a single afternoon's
	 * results print as a fifteen-point swing. Measured in games rather than in
	 * lists, because a rate is only as good as the games under it.
	 *
	 * Read off the spread of the page's own numbers rather than fixed, and per
	 * zone: sideboards are a tenth of the sample main decks are, so a floor taken
	 * over both together would be set by the main deck and would silence the whole
	 * sideboard table.
	 */
	const floors = $derived.by(() => {
		const per = (zone: 'main' | 'side') => {
			const splits = (report?.cards ?? []).flatMap((card) =>
				card.zones.filter((split) => split.zone === zone)
			);
			return {
				games: confidenceFloor(
					splits.map((split) => split.games),
					4
				),
				/**
				 * ...and how many lists, which is not the same question. Two players
				 * who both went deep bring enough games to clear the floor above while
				 * being two people: what the games measure is then how those two played
				 * that weekend, not what the card does.
				 */
				lists: confidenceFloor(
					splits.map((split) => split.decks),
					3
				)
			};
		};

		return { main: per('main'), side: per('side') };
	});

	/**
	 * The difference, or why there isn't one.
	 *
	 * Which side is short matters to whoever reads it: "too thin" beside a card in
	 * a hundred and fifty lists reads as a contradiction, when what is thin is the
	 * handful of lists that left it out. The two cases get their own words.
	 */
	type Delta =
		| { kind: 'value'; value: number }
		| { kind: 'universal' }
		| { kind: 'nearly-universal' }
		| { kind: 'thin' };

	function deltaOf(card: CardRow, zone: 'main' | 'side'): Delta {
		const split = zoneOf(card, zone);
		if (!split || !split.without) return { kind: 'universal' };

		const floor = floors[zone];
		if (split.games < floor.games || split.decks < floor.lists) return { kind: 'thin' };
		if (split.without.games < floor.games || split.without.decks < floor.lists) {
			return { kind: 'nearly-universal' };
		}

		return { kind: 'value', value: split.winPercentage - split.without.winPercentage };
	}

	/** Cards that appear in a zone at all, grouped by how widely they are played. */
	function banded(zone: 'main' | 'side') {
		const rows = (report?.cards ?? [])
			.filter((card) => decksIn(card, zone) > 0)
			.sort((a, b) => decksIn(b, zone) - decksIn(a, zone) || a.name.localeCompare(b.name));

		return INCLUSION_BANDS.map((band) => ({
			id: band.id as BandId,
			cards: rows.filter((card) => bandOf(inclusionOf(card, zone)) === band.id)
		})).filter((group) => group.cards.length > 0);
	}

	const mainBands = $derived(banded('main'));
	const sideBands = $derived(banded('side'));

	const BAND_LABEL: Record<BandId, string> = {
		core: m.archetype_band_core(),
		common: m.archetype_band_common(),
		flex: m.archetype_band_flex()
	};

	const BAND_HINT: Record<BandId, string> = {
		core: m.archetype_band_core_hint({ min: INCLUSION_BANDS[0].min }),
		common: m.archetype_band_common_hint({
			min: INCLUSION_BANDS[1].min,
			max: INCLUSION_BANDS[0].min
		}),
		flex: m.archetype_band_flex_hint({ max: INCLUSION_BANDS[1].min })
	};

	/** Only the counts the data actually uses - SWU allows three copies. */
	const quantities = $derived.by(() => {
		const seen: number[] = [];
		for (const card of report?.cards ?? []) {
			for (const copy of card.copies) {
				if (!seen.includes(copy.quantity)) seen.push(copy.quantity);
			}
		}
		return seen.sort((a, b) => a - b);
	});

	const copyOf = (card: CardRow, zone: 'main' | 'side', quantity: number) =>
		card.copies.find((copy) => copy.zone === zone && copy.quantity === quantity) ?? null;

	/** Two points either side of the archetype's own rate counts as level. */
	const EDGE = 2;

	/**
	 * Whether a restricted report holds enough to paint anything.
	 *
	 * One matchup is a slice of a slice: an archetype with 400 games over the
	 * field can have 30 against one opponent, and split by card and copy count
	 * that is a handful each. Below the floor the tables still render - the counts
	 * are the answer, and hiding them would hide that the answer is "not enough
	 * data" - but nothing in them is painted as good or bad.
	 */
	const thin = $derived(!!data.versus && (baseline?.games ?? 0) < 30);

	/** Same rule as everywhere else, read off the archetype's own lists. */
	const minDecksForColour = $derived(confidenceFloor([lists], 3));

	/**
	 * A win rate is painted on the cell, not on the digits.
	 *
	 * Everything in these tables is a percentage, and a table where a share, a win
	 * rate and a difference are all dark grey numerals of the same size is a table
	 * a reader has to decode column by column. So each kind gets its own way of
	 * being drawn: a share fills its cell as a bar, a win rate tints its cell
	 * towards the colour it deserves, and the difference - the only signed number
	 * here - keeps the coloured digits.
	 *
	 * The tint deepens with the gap so a column can be scanned rather than read,
	 * and stops entirely below the sample floor: a cell nobody has played enough
	 * has no business looking like an answer.
	 */
	function rateStyle(split: { decks: number; winPercentage: number } | null): string {
		if (!split || thin || split.decks < minDecksForColour) return '';

		const gap = split.winPercentage - (baseline?.winPercentage ?? 50);
		if (Math.abs(gap) < EDGE) return '';

		const token = gap > 0 ? '--color-success' : '--color-destructive';
		const strength = Math.min(5 + Math.abs(gap) * 1.1, 20);
		return `background-color: color-mix(in oklab, var(${token}) ${strength}%, transparent)`;
	}

	const rateClass = (split: { decks: number; winPercentage: number }) =>
		thin || split.decks < minDecksForColour ? WEAK_CLASS : 'text-foreground';

	/**
	 * The share as a bar the width of itself, drawn behind its own number.
	 *
	 * Neutral rather than a hue, and growing leftwards from the digits it belongs
	 * to: colour on this page means a win rate is above or below the archetype,
	 * and a teal bar beside a green cell asked the reader to tell two greens
	 * apart to learn they meant different things.
	 */
	const shareStyle = (pct: number) =>
		`background: linear-gradient(to left, color-mix(in oklab, var(--color-muted-foreground) 18%, transparent) ${pct}%, transparent ${pct}%)`;

	/**
	 * Read matchups, then thin ones - not one list sorted by win rate.
	 *
	 * A single 2-0 against a fringe deck is a 100% matchup, and sorted purely by
	 * rate it would sit above every matchup the reader can act on. The mirror is
	 * dropped: it is 50% by construction and says nothing about the deck.
	 */
	const played = $derived(
		(body.current.matchups ?? []).filter(
			(row) => !(row.leader === deck.leader && row.base === deck.base)
		)
	);

	const minMatchupMatches = $derived(
		confidenceFloor(
			played.map((row) => row.matches),
			3
		)
	);

	const rankedMatchups = $derived(
		[...played].sort((a, b) => {
			const aThin = a.matches < minMatchupMatches;
			const bThin = b.matches < minMatchupMatches;
			if (aThin !== bThin) return aThin ? 1 : -1;
			return aThin ? b.matches - a.matches : b.winPercentage - a.winPercentage;
		})
	);

	function matchupClass(row: Matchup): string {
		if (row.matches < minMatchupMatches) return 'text-muted-foreground';
		if (row.winPercentage >= 55) return 'text-success font-medium';
		if (row.winPercentage <= 45) return 'text-destructive font-medium';
		return 'text-foreground';
	}

	type Opponent = { id: string; leader: string; base: string };

	/**
	 * Searched over the matchups this page already holds rather than against the
	 * API: the right options are exactly the archetypes this deck has faced, and
	 * every other one would answer an empty table.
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
			.map((row) => ({ id: `${slug(row.leader)}--${slug(row.base)}`, ...row }));
	}

	const picked = $derived(
		data.versus
			? [{ id: `${slug(data.versus.leader)}--${slug(data.versus.base)}`, ...data.versus }]
			: []
	);

	function pickOpponent(chosen: Opponent[]) {
		const one = chosen.at(-1);
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the page's own address with one search param changed, not a route to resolve
		goto(withParam('vs', one ? one.id : null), {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	}

	/**
	 * The full list, already narrowed to this archetype.
	 *
	 * The scope travels too, so "all of them" means all of them inside what the
	 * reader was looking at rather than the whole archive. The leader half has no
	 * chip of its own on that page - its picker filters by printing, and an
	 * archetype is a label over several - so it filters silently while the base
	 * shows; the alternative was a link landing on an unfiltered list, which is
	 * worse than a filter without a chip.
	 */
	const listsHref = $derived.by(() => {
		const q = encodeListQuery({
			filters: [
				...decodeListQuery(data.q).filters,
				{ field: 'leaderLabel', operator: 'eq', value: deck.leader },
				{ field: 'baseArchetype', operator: 'eq', value: deck.base }
			],
			sort: [{ field: 'rank', direction: 'asc' }]
		});
		return `${resolve('/decklists')}?${new URLSearchParams({ [LIST_QUERY_PARAM]: q })}`;
	});
</script>

{#snippet figure(label: string, value: string, hint: string, tone: string = '')}
	<div class="flex min-w-0 flex-col">
		<span class="truncate text-xs text-muted-foreground">{label}</span>
		<span class="text-lg font-semibold tabular-nums {tone}">{value}</span>
		<span class="truncate text-xs text-muted-foreground">{hint}</span>
	</div>
{/snippet}

<!-- A rate and the lists it rests on, in one cell: the count is what makes the
	 percentage readable, so it is never a hover away. -->
{#snippet rateCell(
	split: { decks: number; matches: number; winPercentage: number } | null,
	rule: string,
	/**
	 * The control group, which is a different kind of number from the ones
	 * beside it.
	 *
	 * Painted like them it was indistinguishable from a copy count: four cells
	 * of the same tinted percentage in a row, and only the heading said which
	 * one was the thing the others are measured against. It is the baseline, so
	 * it gets no verdict - a neutral band and quiet digits - and the reader can
	 * see at a glance where the comparison starts and where the answers begin.
	 */
	baseline = false
)}
	<td
		class="border-l px-2 py-1.5 text-right {rule} {baseline ? 'bg-muted/40' : ''}"
		style={baseline ? '' : rateStyle(split)}
	>
		{#if split}
			<div
				class="flex flex-col items-end leading-tight"
				title={m.cards_cell_detail({
					winPercentage: split.winPercentage.toFixed(1),
					matches: split.matches,
					decks: split.decks
				})}
			>
				<span class="tabular-nums {baseline ? 'text-muted-foreground' : rateClass(split)}">
					{split.winPercentage.toFixed(0)}%
				</span>
				<span class="text-xs text-muted-foreground tabular-nums">{split.decks}</span>
			</div>
		{:else}
			<span class="text-muted-foreground">&mdash;</span>
		{/if}
	</td>
{/snippet}

{#snippet zoneTable(zone: 'main' | 'side', bands: { id: BandId; cards: CardRow[] }[])}
	<!-- Separate borders, and every rule drawn by a cell: with the collapsed
		 borders the rest of the app uses, Chromium leaves a hairline between the
		 head and the rows scrolling under it. -->
	<table class="w-full border-separate border-spacing-0 text-left text-sm">
		<thead class="sticky top-0 z-10 bg-muted text-muted-foreground [&_th]:bg-muted">
			<tr class="[&>th]:border-b [&>th]:border-border/60">
				<th class="px-3 py-2 font-medium" rowspan="2">{m.archetype_column_card()}</th>
				<th class="border-b border-l border-border px-2 py-2 text-right font-medium" rowspan="2">
					{m.archetype_column_inclusion()}
				</th>
				<!-- The control group before the copies it is the control for: the
					 reader compares each copy count against it, and a baseline printed
					 after the numbers it explains is read second. -->
				<th
					class="border-b border-l border-border bg-muted/40 px-2 py-2 text-right font-medium"
					rowspan="2"
				>
					{m.cards_without()}
				</th>
				<th
					class="border-l border-border px-2 py-2 text-center font-medium"
					colspan={quantities.length}
				>
					{m.archetype_column_copies()}
				</th>
				<th class="border-b border-l border-border px-2 py-2 text-right font-medium" rowspan="2">
					{m.archetype_column_delta()}
				</th>
			</tr>
			<tr class="[&>th]:border-b [&>th]:border-b-border">
				{#each quantities as quantity, index (quantity)}
					<th
						class="border-l px-2 py-1 text-right text-xs font-medium {index === 0
							? 'border-border'
							: 'border-border/50'}"
					>
						{quantity}
					</th>
				{/each}
			</tr>
		</thead>
		<tbody class="[&>tr+tr>td]:border-t [&>tr+tr>td]:border-t-border/60">
			{#each bands as band (band.id)}
				<!-- The band as a row inside the table rather than a table of its own:
					 three bands times two zones meant six heads repeated down the page.
					 The threshold rides on the label because the band is a choice
					 somebody made and a reader is owed the number. -->
				<tr>
					<td class="bg-accent/40 px-3 py-1.5" colspan={quantities.length + 4}>
						<span class="text-sm font-semibold text-foreground">{BAND_LABEL[band.id]}</span>
						<span class="text-xs text-muted-foreground">{BAND_HINT[band.id]}</span>
					</td>
				</tr>
				{#each band.cards as card (card.name)}
					{@const split = zoneOf(card, zone)}
					{@const delta = deltaOf(card, zone)}
					<tr class="hover:bg-accent/50">
						<td class="px-3 py-1.5">
							<div class="flex items-center gap-2">
								<CardImage name={card.name} class="h-12 w-9 shrink-0 rounded bg-muted" />
								<div class="flex min-w-0 flex-col items-start gap-0.5">
									<CardName name={card.name} class="block max-w-32" />
									{#if zone === 'main' && isSignature(card)}
										<span
											class="rounded-full border border-primary/50 px-1.5 text-[0.6875rem] text-primary"
											title={m.archetype_signature_title({ lift: (card.lift ?? 0).toFixed(1) })}
										>
											{m.archetype_signature()}
										</span>
									{/if}
								</div>
							</div>
						</td>
						<td
							class="border-l border-border px-2 py-1.5 text-right whitespace-nowrap"
							style={shareStyle(inclusionOf(card, zone))}
						>
							<div
								class="flex flex-col items-end leading-tight"
								title={m.archetype_inclusion_detail({
									decks: decksIn(card, zone),
									total: lists
								})}
							>
								<span class="tabular-nums">{inclusionOf(card, zone).toFixed(0)}%</span>
								<span class="text-xs text-muted-foreground tabular-nums">
									{decksIn(card, zone)}
								</span>
							</div>
						</td>
						{@render rateCell(split?.without ?? null, 'border-border', true)}
						{#each quantities as quantity, index (quantity)}
							{@render rateCell(
								copyOf(card, zone, quantity),
								index === 0 ? 'border-border' : 'border-border/50'
							)}
						{/each}
						<td class="border-l border-border px-2 py-1.5 text-right">
							{#if delta.kind === 'value'}
								<span class="tabular-nums {delta.value >= 0 ? 'text-success' : 'text-destructive'}">
									{delta.value >= 0 ? '+' : ''}{delta.value.toFixed(1)}
								</span>
							{:else}
								<!-- Wrapping, and narrow: these are sentences in a column of
									 numbers, and letting one of them set the column's width
									 pushed the whole table out of its panel. -->
								<span class="ml-auto block max-w-24 text-xs leading-tight text-muted-foreground">
									{delta.kind === 'universal'
										? m.archetype_delta_none()
										: delta.kind === 'nearly-universal'
											? m.archetype_delta_universal()
											: m.archetype_delta_thin()}
								</span>
							{/if}
						</td>
					</tr>
				{/each}
			{/each}
		</tbody>
	</table>
{/snippet}

{#snippet zonePanel(zone: 'main' | 'side', bands: { id: BandId; cards: CardRow[] }[])}
	<section class="flex min-w-0 flex-col gap-2">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2 class="text-base font-semibold">
				{zone === 'main' ? m.archetype_zone_main() : m.archetype_zone_side()}
			</h2>
			<Explain topic="cards" label={m.method_topic_cards()} note={m.method_cards_p1()} />
		</div>
		{#if bands.length === 0}
			<div class="rounded-lg border border-border p-3">
				<p class="text-sm text-muted-foreground">{m.common_no_results()}</p>
			</div>
		{:else}
			<!-- Capped and scrolled rather than run out down the page: a decklist is
				 sixty-odd rows, and a page as tall as its longest table is a page whose
				 height is decided by the deck rather than by the reader. -->
			<div
				class="scrollbar-visible overflow-auto rounded-lg border border-border"
				use:fitViewport={{ min: 280 }}
			>
				{@render zoneTable(zone, bands)}
			</div>
		{/if}
	</section>
{/snippet}

<div class="mx-auto flex w-full max-w-7xl flex-col gap-5">
	<PageTitle {title} back={resolve('/meta')} backLabel={m.archetype_back()} />

	<!-- The same bar as the table this page is opened from: every number below is
		 a cross-section of one scope, and a page that shows one without letting the
		 reader move it is a screenshot. -->
	<TimeWindows {query} />

	<FilterBar {filters} {query} />

	<MethodLinks
		topics={[
			{ topic: 'cards', label: m.method_topic_cards() },
			{ topic: 'win', label: m.meta_win_rate() },
			{ topic: 'relevance', label: m.meta_relevance() },
			{ topic: 'sample', label: m.method_topic_sample() }
		]}
	/>

	<CoverageNote q={data.q} />

	{#if data.outOfScope}
		<Card><p class="text-sm text-muted-foreground">{m.archetype_out_of_scope()}</p></Card>
	{/if}

	<!-- The header answers "is this deck any good" before anything else on the
		 page tries to answer "what is in it". -->
	<Card>
		<!-- Art beside the figures only where both fit whole: at 1024 the five of
			 them plus the leader ran four pixels past the window. -->
		<div class="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
			<!-- The art and the base name take the width they need; the figures take
				 what is left and truncate their own captions.
				 Sized the other way round, this group's box was whatever the figures
				 did not want - and since its contents refuse to shrink, a long base
				 name was painted straight over the first figure instead of stopping
				 at the edge of a box too small for it. -->
			<div class="flex shrink-0 items-center gap-3">
				<CardImage name={deck.leader} type="Leader" class="h-20 w-30 shrink-0 rounded bg-muted" />
				<span class="flex shrink-0 items-center gap-2 whitespace-nowrap">
					<span class="h-2.5 w-2.5 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
					<span class="text-sm text-muted-foreground">{deck.base}</span>
				</span>
			</div>

			<!-- Every figure carries the sample it rests on, in the line under it.
				 A percentage on its own is the thing this site exists not to show. -->
			{#if !data.outOfScope}
				<div class="grid min-w-0 flex-1 grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 2xl:grid-cols-6">
					{@render figure(
						m.archetype_rank(),
						`#${data.rank}`,
						m.archetype_rank_detail({ total: data.fieldSize })
					)}
					{@render figure(
						m.meta_win_rate(),
						`${deck.winPercentage.toFixed(1)}%`,
						`${deck.rawWinPercentage.toFixed(1)}% ${m.meta_win_raw_hint()}`
					)}
					<!-- Beside the win rate it is read against: the gap between the two
						 is whether this deck's record was made against the decks that
						 matter. -->
					{@render figure(
						m.meta_meta_win_rate(),
						`${deck.metaWinPercentage.toFixed(1)}%`,
						`${WIN_BAND_LABEL[deck.band]()} · ${formatInterval(deck.metaWinInterval)}`,
						WIN_BAND_CLASS[deck.band]
					)}
					{@render figure(
						m.meta_conversion(),
						deck.conversionPercentage === null ? '—' : `${deck.conversionPercentage.toFixed(1)}%`,
						m.meta_conversion_entries({ entries: deck.conversionEntries })
					)}
					<!-- The scope's share, and under it what it did last weekend: the two
						 answer different questions - "how big is this deck in what I am
						 looking at" and "is it growing" - and the second is the one a
						 reader came back on Monday for. -->
					<div class="flex min-w-0 flex-col">
						<span class="truncate text-xs text-muted-foreground">{m.meta_share()}</span>
						<span class="text-lg font-semibold tabular-nums">
							{deck.metaPercentage.toFixed(1)}%
						</span>
						{#if body.current.movement && body.current.movement.metaDelta !== null}
							<span class="truncate text-xs tabular-nums">
								<span
									class={body.current.movement.metaDelta > 0
										? 'text-success'
										: body.current.movement.metaDelta < 0
											? 'text-destructive'
											: 'text-muted-foreground'}
								>
									{body.current.movement.metaDelta > 0
										? '+'
										: ''}{body.current.movement.metaDelta.toFixed(1)}
								</span>
								<span class="text-muted-foreground">{m.archetype_since_last_week()}</span>
							</span>
						{:else}
							<span class="truncate text-xs text-muted-foreground">
								{m.archetype_share_detail({ entries: deck.entries })}
							</span>
						{/if}
					</div>
					{@render figure(
						m.meta_matches(),
						String(deck.totalMatches),
						m.archetype_matches_detail({ games: deck.totalGames })
					)}
				</div>
			{/if}
		</div>
	</Card>

	{#if !data.outOfScope}
		{#if !report || lists === 0}
			<Card><p class="text-sm text-muted-foreground">{m.archetype_no_cards()}</p></Card>
		{:else}
			<!-- The two controls that move every number in the tables, side by side
				 and above them: which lists, and against whom. -->
			<div class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
				<div class="flex flex-col gap-2">
					<span class="text-sm font-medium">{m.archetype_among()}</span>
					<nav class="flex flex-wrap gap-2" aria-label={m.archetype_among()}>
						{#each POPULATIONS as option (option.id)}
							{@const active = data.population === option.id}
							{@const href = withParam('among', option.id === 'all' ? null : option.id)}
							<Button
								variant={active ? 'primary' : 'outline'}
								size="sm"
								{href}
								aria-current={active ? 'page' : undefined}
								onclick={(event: MouseEvent) => replaceWith(event, href)}
							>
								{option.label}
							</Button>
						{/each}
					</nav>
				</div>

				{#if played.length > 0}
					<div class="w-full lg:max-w-sm">
						<Autocomplete
							label={m.cards_versus_label()}
							placeholder={m.filters_search()}
							single
							selected={picked}
							fetcher={searchOpponents}
							getId={(row: Opponent) => row.id}
							getLabel={(row: Opponent) => deckLabel(row.leader, row.base)}
							onchange={pickOpponent}
						/>
					</div>
				{/if}
			</div>

			<p class="text-sm text-muted-foreground">
				{data.versus ? m.cards_hint_versus() : m.archetype_among_hint()}
			</p>

			<BiasNotice cut={populationCut} />

			{#if thin}
				<!-- Stated rather than implied by grey numbers: one matchup is a slice
					 of a slice, and a reader who has just narrowed to it is the one most
					 likely to over-read what comes back. -->
				<p class="text-sm text-warning">
					{m.cards_versus_thin({ games: baseline?.games ?? 0 })}
				</p>
			{/if}

			<!-- The tables below answer "what does each card do"; this puts the answer
				 together as a list somebody can take to a tournament. Before them, since
				 it is the conclusion and the tables are the working. -->
			{#if body.current.suggestion && body.current.suggestion.mainCount > 0}
				{@const suggestion = body.current.suggestion}
				<DeckSuggestion {suggestion}>
					{#snippet extra()}
						<CollectionCoverage
							cards={[
								...(suggestion.leaderCard
									? [
											{
												name: suggestion.leaderCard.subtitle
													? `${suggestion.leaderCard.name} | ${suggestion.leaderCard.subtitle}`
													: suggestion.leaderCard.name,
												quantity: 1
											}
										]
									: []),
								...(suggestion.baseCard ? [{ name: suggestion.baseCard.name, quantity: 1 }] : []),
								...suggestion.main.map((slot) => ({ name: slot.name, quantity: slot.quantity })),
								...suggestion.side.map((slot) => ({ name: slot.name, quantity: slot.quantity }))
							]}
							source={deckLabel(deck.leader, deck.base)}
						/>
					{/snippet}
				</DeckSuggestion>
			{/if}

			<!-- Which aspect to name when a card is taken from a deck of this archetype.
				 The card tables answer what to play; this answers what to say, which is a
				 question asked at the table. On its own row: it is one short list, and
				 inside the grid below it took the main deck's column and pushed the
				 sideboard out of line with it. -->
			{#if spread.length > 0}
				<Card><AspectSpread items={spread} note={m.aspects_spread_typical()} /></Card>
			{/if}

			<!-- Main and sideboard beside each other where there is room: they are two
				 questions, and stacking them put the second one a decklist's height
				 below the first. -->
			<div class="grid grid-cols-1 gap-5 xl:grid-cols-2">
				{@render zonePanel('main', mainBands)}
				{@render zonePanel('side', sideBands)}
			</div>

			<div>
				<CsvButton
					filename={`${deck.leader}-${deck.base}-cards`}
					columns={CARD_CSV}
					rows={cardCsvRows}
				/>
			</div>
			<p class="text-xs text-muted-foreground">{m.archetype_reading_hint()}</p>
			<p class="text-xs text-muted-foreground">{m.archetype_delta_hint()}</p>
		{/if}

		<div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
			{#if rankedMatchups.length > 0}
				<section class="flex min-w-0 flex-col gap-2">
					<div class="flex flex-wrap items-baseline justify-between gap-2">
						<h2 class="text-base font-semibold">{m.deck_matchups_title()}</h2>
						<span class="flex items-baseline gap-3 text-xs text-muted-foreground">
							{m.deck_matchups_hint({ matches: minMatchupMatches })}
							<Explain
								topic="matchups"
								label={m.method_topic_matchups()}
								note={m.method_matchups_p1()}
							/>
						</span>
					</div>
					<div class="scrollbar-visible max-h-96 overflow-auto rounded-lg border border-border">
						<table class="w-full border-separate border-spacing-0 text-left text-sm">
							<thead class="sticky top-0 z-10 bg-muted text-muted-foreground [&_th]:bg-muted">
								<tr class="[&>th]:border-b [&>th]:border-border">
									<th class="px-3 py-2 font-medium">{m.matchups_deck()}</th>
									<th class="px-2 py-2 text-right font-medium whitespace-nowrap">
										{m.meta_win_rate()}
									</th>
									<th class="px-3 py-2 text-right font-medium whitespace-nowrap">
										{m.players_record()}
									</th>
								</tr>
							</thead>
							<tbody class="[&>tr+tr>td]:border-t [&>tr+tr>td]:border-t-border/60">
								{#each rankedMatchups as row (`${row.leader}||${row.base}`)}
									<tr class="hover:bg-accent/50">
										<td class="px-3 py-1.5">
											<!-- The opponent's name is how the reader restricts the two
												 tables to that matchup: it is the question they are
												 already asking while reading the row. -->
											<!-- eslint-disable svelte/no-navigation-without-resolve -- withParam returns this page's own address with one search param changed; there is no route to resolve -->
											<a
												href={withParam('vs', `${slug(row.leader)}--${slug(row.base)}`)}
												class="flex min-w-0 items-center gap-2 hover:underline"
												title={m.cards_versus_hint()}
											>
												<CardImage
													name={row.leader}
													type="Leader"
													class="h-10 w-15 shrink-0 rounded bg-muted"
												/>
												<span class="flex min-w-0 flex-col leading-tight">
													<span class="max-w-40 truncate" title={row.leader}>{row.leader}</span>
													<span
														class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
													>
														<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(row.aspect)}"
														></span>
														<span class="truncate">{row.base}</span>
													</span>
												</span>
											</a>
											<!-- eslint-enable svelte/no-navigation-without-resolve -->
										</td>
										<td class="px-2 py-1.5 text-right tabular-nums {matchupClass(row)}">
											{row.winPercentage.toFixed(1)}%
										</td>
										<td class="px-3 py-1.5 text-right whitespace-nowrap tabular-nums">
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
				</section>
			{/if}

			<!-- Whose list to copy, which is the question a deck page is opened with
				 once "is it good" has been answered above. -->
			{#if body.current.pilots && body.current.pilots.pilots.length > 0}
				{@const palmares = body.current.pilots}
				<section class="flex min-w-0 flex-col gap-2">
					<div class="flex flex-wrap items-baseline justify-between gap-2">
						<h2 class="text-base font-semibold">{m.archetype_pilots_title()}</h2>
						<span class="text-xs text-muted-foreground tabular-nums">
							{m.archetype_pilots_palmares({ top8: palmares.top8, titles: palmares.titles })}
							{#if palmares.titleConversion !== null}
								· {m.archetype_pilots_conversion({
									conversion: palmares.titleConversion.toFixed(0)
								})}
							{/if}
						</span>
					</div>
					<p class="text-xs text-muted-foreground">{m.archetype_pilots_hint()}</p>
					<ul class="flex flex-col divide-y divide-border rounded-lg border border-border">
						{#each palmares.pilots as pilot (pilot.playerId)}
							<li>
								<a
									class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-sm hover:bg-accent/50"
									href={resolve('/(site)/(public)/players/[id]', { id: String(pilot.playerId) })}
								>
									<span class="min-w-0 flex-1 truncate font-medium">{pilot.name}</span>
									<span class="shrink-0 text-xs tabular-nums">
										{m.matchups_record({
											wins: pilot.wins,
											losses: pilot.losses,
											draws: pilot.draws
										})}
									</span>
									<span class="w-full text-xs text-muted-foreground tabular-nums">
										{m.archetype_pilot_detail({
											titles: pilot.titles,
											top8: pilot.top8,
											entries: pilot.entries
										})}
									</span>
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if body.current.lists && body.current.lists.length > 0}
				<section class="flex min-w-0 flex-col gap-2">
					<div class="flex flex-wrap items-baseline justify-between gap-2">
						<h2 class="text-base font-semibold">{m.archetype_lists_title()}</h2>
						<!-- eslint-disable svelte/no-navigation-without-resolve -- listsHref resolves the decklists route and appends the archetype as a query string; the rule cannot see through the call -->
						<a
							class="inline-flex min-h-8 items-center text-sm text-primary hover:underline"
							href={listsHref}
						>
							{m.archetype_lists_all()}
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</div>
					{#if unreadable > 0}
						<p class="text-xs text-muted-foreground">
							{m.archetype_lists_unreadable({ count: unreadable })}
						</p>
					{/if}
					<div class="scrollbar-visible max-h-96 overflow-auto rounded-lg border border-border">
						<ul class="flex flex-col divide-y divide-border">
							{#each body.current.lists as entry (entry.id)}
								<li>
									<a
										class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm hover:bg-accent/50"
										href={resolve('/(site)/(public)/entries/[id]', { id: String(entry.id) })}
									>
										<span class="w-8 shrink-0 font-semibold tabular-nums">
											{entry.rank ? `#${entry.rank}` : '—'}
										</span>
										<span class="min-w-0 flex-1 truncate">{entry.playerName}</span>
										<CountryFlag country={entry.tournament.country} />
										<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
											{entry.tournament.date ? formatDate(entry.tournament.date) : ''}
										</span>
									</a>
								</li>
							{/each}
						</ul>
					</div>
				</section>
			{/if}
		</div>
	{/if}
</div>
