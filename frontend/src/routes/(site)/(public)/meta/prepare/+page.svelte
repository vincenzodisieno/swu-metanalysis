<script lang="ts">
	import { untrack } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Upload from '@lucide/svelte/icons/upload';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$lib/paths';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath, slug } from '$lib/archetype';
	import { aspectDot } from '$lib/aspects';
	import { cardArtState } from '$lib/cards.svelte';
	import { confidenceFloor, weakClass } from '$lib/confidence';
	import Autocomplete from '$lib/components/common/Autocomplete.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Card from '$lib/components/common/Card.svelte';
	import CardImage from '$lib/components/common/CardImage.svelte';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import MethodLinks from '$lib/components/common/MethodLinks.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import Stat from '$lib/components/common/Stat.svelte';
	import Table, { type Column } from '$lib/components/common/Table.svelte';
	import TimeWindows from '$lib/components/common/TimeWindows.svelte';
	import { createScopedListQuery, deckFilters, facetsState } from '$lib/facets.svelte';
	import { errorOf } from '$lib/collection.svelte';
	import type { FilterOption } from '$lib/list-query.svelte';
	import type { Registry } from '$api-registry/schema';

	type Report = Registry['meta.meta.field']['types']['response']['data'];
	type Candidate = Report['candidates'][number];
	type FieldDeck = Report['field'][number];
	type DeckReport = NonNullable<Registry['meta.meta.field_deck']['types']['response']['data']>;
	type Matchup = DeckReport['matchups'][number];
	type Practice = Registry['meta.meta.practice']['types']['response']['data'];
	type PracticeOpponent = Practice['opponents'][number];
	type PracticeGap = Practice['practice'][number];
	type Deck = { leader: string; base: string };
	type Spec = { decks: (Deck & { weight: number })[]; rest: boolean };

	/**
	 * The tournament a reader expects, and what does well against it.
	 *
	 * Everything on screen rides in the address - the scope, the field, the deck
	 * being looked at - so a preparation is a link one can send to a team-mate
	 * the night before, and it opens on exactly the same field.
	 */
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);
	const filters = $derived(deckFilters(query));

	function readSpec(): Spec | null {
		const raw = page.url.searchParams.get('field');
		if (!raw) return null;
		try {
			const parsed = JSON.parse(raw) as Spec;
			return Array.isArray(parsed.decks) ? parsed : null;
		} catch {
			return null;
		}
	}

	function readDeck(): Deck | null {
		const leader = page.url.searchParams.get('leader');
		const base = page.url.searchParams.get('base');
		return leader && base ? { leader, base } : null;
	}

	const readFieldCountry = () => page.url.searchParams.get('fieldCountry');

	let spec = $state<Spec | null>(untrack(readSpec));
	let selected = $state<Deck | null>(untrack(readDeck));
	let fieldCountry = $state<string | null>(untrack(readFieldCountry));

	const specParam = $derived(spec ? JSON.stringify(spec) : '');

	let report = $state<Report | null>(null);
	let loading = $state(true);
	let loadError = $state(false);

	let deckReport = $state<DeckReport | null>(null);
	let deckLoading = $state(false);
	let deckMissing = $state(false);

	function setParams(values: Record<string, string | null>) {
		const url = new URL(window.location.href);
		for (const [name, value] of Object.entries(values)) {
			if (value === null || value === '') url.searchParams.delete(name);
			else url.searchParams.set(name, value);
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with its search params changed, not a route to resolve
		goto(url, { keepFocus: true, noScroll: true, replaceState: true });
	}

	$effect(() => {
		const field = specParam;
		if (field !== (page.url.searchParams.get('field') ?? '')) setParams({ field });
	});

	$effect(() => {
		const country = fieldCountry ?? '';
		if (country !== (readFieldCountry() ?? '')) setParams({ fieldCountry: country });
	});

	$effect(() => {
		const deck = selected;
		const leader = deck?.leader ?? '';
		const base = deck?.base ?? '';
		if (
			leader !== (page.url.searchParams.get('leader') ?? '') ||
			base !== (page.url.searchParams.get('base') ?? '')
		) {
			setParams({ leader, base });
		}
	});

	$effect(() => {
		const q = query.param;
		const field = specParam;
		const country = fieldCountry;
		cardArtState.load();
		if (!ready) return;

		untrack(async () => {
			loading = true;
			const [result, error] = await api
				.request('meta.meta.field', {
					query: { q, field: field || undefined, fieldCountry: country ?? undefined }
				})
				.safe();
			loading = false;
			if (error) {
				loadError = true;
				return;
			}
			loadError = false;
			report = result.data;
		});
	});

	$effect(() => {
		const q = query.param;
		const field = specParam;
		const country = fieldCountry;
		const deck = selected;
		if (!ready || !deck) {
			deckReport = null;
			return;
		}

		untrack(async () => {
			deckLoading = true;
			const [result, error] = await api
				.request('meta.meta.field_deck', {
					query: {
						q,
						field: field || undefined,
						fieldCountry: country ?? undefined,
						leader: deck.leader,
						base: deck.base
					}
				})
				.safe();
			deckLoading = false;
			deckReport = error ? null : result.data;
			deckMissing = !error && result.data === null;
		});
	});

	/**
	 * The reader's own games, from Karabast's export of one deck. Held by the page
	 * only: the export is a running total, so the next one replaces it, and it is
	 * far too long to ride in the address with the rest.
	 */
	let practiceCsv = $state<string | null>(null);
	let practiceFile = $state('');
	let practice = $state<Practice | null>(null);
	let practiceLoading = $state(false);
	let practiceFailure = $state<string | null>(null);

	async function readExport(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		if (!file) return;
		practiceFile = file.name;
		practiceCsv = await file.text();
		// Picking the same file again, once Karabast has more games in it, must read it again.
		input.value = '';
	}

	function clearPractice() {
		practiceCsv = null;
		practiceFile = '';
		practiceFailure = null;
	}

	$effect(() => {
		const q = query.param;
		const field = specParam;
		const country = fieldCountry;
		const deck = selected;
		const csv = practiceCsv;
		if (!ready || !csv) {
			practice = null;
			return;
		}

		untrack(async () => {
			practiceLoading = true;
			const [result, error] = await api
				.request('meta.meta.practice', {
					body: {
						q,
						field: field || undefined,
						fieldCountry: country ?? undefined,
						leader: deck?.leader,
						base: deck?.base,
						csv
					}
				})
				.safe();
			practiceLoading = false;
			if (error) {
				practice = null;
				practiceFailure = errorOf(error) ? m.practice_unreadable() : m.common_error_generic();
				return;
			}
			practiceFailure = null;
			practice = result.data;
		});
	});

	/** Karabast records hardly ever hold a draw, and a column of "0P" is noise. */
	const recordOf = (record: { wins: number; losses: number; draws: number }) =>
		record.draws > 0 ? m.matchups_record(record) : m.matchups_record_no_draws(record);

	/** The verdict on the margin, read off its interval rather than the point. */
	function marginReading(report: Practice): string {
		if (!report.rated) return '';
		const [low, high] = report.rated.marginInterval;
		if (low > 0) return m.practice_ahead();
		if (high < 0) return m.practice_behind();
		return m.practice_even();
	}

	const OPPONENT_ROWS = 15;
	let showAllOpponents = $state(false);
	const shownOpponents = $derived(
		showAllOpponents
			? (practice?.opponents ?? [])
			: (practice?.opponents ?? []).slice(0, OPPONENT_ROWS)
	);

	const keyOf = (deck: Deck) => `${deck.leader}||${deck.base}`;
	const round1 = (value: number) => Math.round(value * 10) / 10;

	/**
	 * The field as the reader is editing it.
	 *
	 * Until the first edit there is no spec - the field is the scope's own - so
	 * the first change starts from what is on screen: the named decks at the
	 * shares shown, and the rest kept.
	 */
	function editable(): Spec {
		if (spec) return { decks: spec.decks.map((deck) => ({ ...deck })), rest: spec.rest };
		return {
			decks: (report?.field ?? []).map((deck) => ({
				leader: deck.leader,
				base: deck.base,
				weight: round1(deck.weight)
			})),
			rest: true
		};
	}

	function setWeight(deck: Deck, value: number) {
		if (!Number.isFinite(value)) return;
		const next = editable();
		const weight = Math.max(0, Math.min(100, round1(value)));
		const found = next.decks.find((row) => keyOf(row) === keyOf(deck));
		if (found) found.weight = weight;
		else next.decks.push({ leader: deck.leader, base: deck.base, weight });
		spec = next;
	}

	function restore(deck: Deck) {
		const next = editable();
		next.decks = next.decks.filter((row) => keyOf(row) !== keyOf(deck));
		spec = next;
	}

	function toggleRest() {
		const next = editable();
		next.rest = !next.rest;
		spec = next;
	}

	/** What the reader typed for a deck, which is not always what it counts as. */
	const givenWeight = (deck: FieldDeck) =>
		spec?.decks.find((row) => keyOf(row) === keyOf(deck))?.weight ?? round1(deck.weight);

	const excluded = $derived((spec?.decks ?? []).filter((deck) => deck.weight === 0));
	const namedTotal = $derived(
		round1((report?.field ?? []).reduce((sum, deck) => sum + givenWeight(deck), 0))
	);

	const candidates = $derived(report?.candidates ?? []);

	const countryPicked = $derived(
		fieldCountry ? [{ value: fieldCountry, label: fieldCountry }] : []
	);

	async function searchCountries(search: string): Promise<FilterOption[]> {
		const word = search.trim().toLowerCase();
		return facetsState.countries.filter((country) => country.label.toLowerCase().includes(word));
	}

	/**
	 * A country in the filter bar narrows the matchups too, which is the one
	 * reading this box exists to avoid - and the natural place to look for a
	 * country, so it is the mistake people make.
	 */
	const scopeCountry = $derived(String(query.valueOf('country') ?? ''));

	function worldMatchups() {
		if (!fieldCountry) {
			fieldCountry = scopeCountry;
			spec = null;
		}
		query.clear('country');
	}

	/**
	 * Shares typed for one country's field mean nothing in another's, so a new
	 * country starts again from its own meta.
	 */
	function chooseCountry(chosen: FilterOption[]) {
		const country = chosen[0]?.value ?? null;
		if (country === fieldCountry) return;
		fieldCountry = country;
		spec = null;
	}

	/** Read off the scope rather than fixed: see confidenceFloor. */
	const floor = $derived(
		confidenceFloor(
			candidates.map((deck) => deck.matches),
			2
		)
	);

	let showThin = $state(false);
	let showAll = $state(false);
	const ROWS = 25;

	const readable = $derived(
		showThin ? candidates : candidates.filter((deck) => deck.matches >= floor)
	);
	const thinCount = $derived(
		candidates.length - candidates.filter((d) => d.matches >= floor).length
	);
	const shown = $derived(showAll ? readable : readable.slice(0, ROWS));
	const rankOf = (deck: Candidate) => readable.indexOf(deck) + 1;

	/** Typed into the add box: the decks of the scope not already named. */
	async function searchDecks(search: string): Promise<Candidate[]> {
		const named = new Set((report?.field ?? []).map(keyOf));
		const words = search.toLowerCase().split(/\s+/).filter(Boolean);
		return candidates
			.filter((deck) => !named.has(keyOf(deck)))
			.filter((deck) => words.every((word) => deck.label.toLowerCase().includes(word)))
			.slice(0, 20);
	}

	async function searchAll(search: string): Promise<Candidate[]> {
		const words = search.toLowerCase().split(/\s+/).filter(Boolean);
		return candidates
			.filter((deck) => words.every((word) => deck.label.toLowerCase().includes(word)))
			.slice(0, 20);
	}

	/**
	 * What an added deck starts at. A deck somebody adds by hand is one they
	 * expect to meet more than the scope says - otherwise it would already be
	 * among the named ones - and the box is right there to set the real figure.
	 */
	const ADDED_WEIGHT = 5;

	let adding = $state<Candidate[]>([]);
	function addDeck(chosen: Candidate[]) {
		const deck = chosen[0];
		adding = [];
		if (deck) setWeight(deck, ADDED_WEIGHT);
	}

	const picked = $derived(
		selected ? candidates.filter((deck) => keyOf(deck) === keyOf(selected as Deck)) : []
	);

	function choose(deck: Deck | null) {
		selected = deck ? { leader: deck.leader, base: deck.base } : null;
	}

	function winClass(pct: number): string {
		if (pct >= 52) return 'text-success';
		if (pct <= 48) return 'text-destructive';
		return 'text-foreground';
	}

	const signedClass = (value: number) =>
		value > 0.5 ? 'text-success' : value < -0.5 ? 'text-destructive' : 'text-muted-foreground';
	const signed = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(1)}`;

	/** Held out of the markup so the anchor fits the one line its lint exemption covers. */
	const CARDS_LINK =
		'inline-flex min-h-8 items-center gap-1 text-xs whitespace-nowrap text-primary hover:underline';
	const cardsLabel = (row: Matchup) => `${m.prepare_cards_against()} ${row.label}`;

	const cardsAgainst = (deck: Deck, opponent: Deck) =>
		`${archetypePath(deck.leader, deck.base)}?vs=${slug(opponent.leader)}--${slug(opponent.base)}`;

	const RANKING: Column<Candidate>[] = $derived([
		{ key: 'rank', header: '#', cell: rankCell },
		{ key: 'deck', header: m.meta_deck(), cell: candidateCell },
		{ key: 'expected', header: m.prepare_expected(), cell: expectedCell },
		{ key: 'delta', header: m.prepare_delta(), cell: deltaCell },
		{ key: 'win', header: m.meta_win_rate(), cell: usualCell, class: 'hidden sm:table-cell' },
		{ key: 'matches', header: m.meta_matches(), cell: matchesCell, class: 'hidden sm:table-cell' },
		{
			key: 'coverage',
			header: m.prepare_coverage(),
			cell: coverageCell,
			class: 'hidden md:table-cell'
		}
	]);

	const MATCHUPS: Column<Matchup>[] = $derived([
		{ key: 'opponent', header: m.prepare_opponent(), cell: opponentCell },
		{ key: 'weight', header: m.prepare_weight(), cell: weightCell },
		{ key: 'record', header: m.meta_record(), cell: recordCell, class: 'hidden sm:table-cell' },
		{ key: 'raw', header: m.prepare_raw(), cell: rawCell, class: 'hidden sm:table-cell' },
		{ key: 'expected', header: m.prepare_expected_matchup(), cell: matchupExpectedCell },
		{ key: 'effect', header: m.prepare_effect(), cell: effectCell },
		{ key: 'cards', header: '', cell: cardsCell }
	]);
</script>

<!-- No art and shorter names on a phone: the figures beside the name are what
	 the tables are for, and at 390px the picture pushed them out of the box. -->
{#snippet deckName(deck: { leader: string; base: string; aspect: string; label: string })}
	<span class="flex min-w-0 items-center gap-2">
		{#if deck.leader}
			<CardImage
				name={deck.leader}
				type="Leader"
				class="hidden h-9 w-13 shrink-0 bg-muted sm:block"
			/>
		{/if}
		<span class="flex min-w-0 flex-col leading-tight">
			<span class="block max-w-28 truncate text-sm font-medium sm:max-w-44" title={deck.label}>
				{deck.leader || deck.base}
			</span>
			{#if deck.leader && deck.base}
				<span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
					{#if deck.aspect}
						<span class="h-2 w-2 shrink-0 rounded-full {aspectDot(deck.aspect)}"></span>
					{/if}
					<span class="block max-w-24 truncate sm:max-w-40">{deck.base}</span>
				</span>
			{/if}
		</span>
	</span>
{/snippet}

{#snippet rankCell(deck: Candidate)}
	<span class="text-muted-foreground tabular-nums">{rankOf(deck)}</span>
{/snippet}

<!-- The name picks the deck for the panel below rather than leaving the page:
	 the question here is how it does against this field, and its own page
	 answers a different one. -->
{#snippet candidateCell(deck: Candidate)}
	<button
		type="button"
		class="flex min-w-0 text-left hover:underline"
		aria-label={m.prepare_select({ deck: deck.label })}
		onclick={() => choose(deck)}
	>
		{@render deckName(deck)}
	</button>
{/snippet}

{#snippet expectedCell(deck: Candidate)}
	<span class="font-semibold tabular-nums {winClass(deck.expectedPercentage)}">
		{deck.expectedPercentage.toFixed(1)}%
	</span>
{/snippet}

{#snippet deltaCell(deck: Candidate)}
	<span class="tabular-nums {signedClass(deck.delta)}">{signed(deck.delta)}</span>
{/snippet}

{#snippet usualCell(deck: Candidate)}
	<span class="tabular-nums">{deck.winPercentage.toFixed(1)}%</span>
{/snippet}

{#snippet matchesCell(deck: Candidate)}
	<span class="tabular-nums {weakClass(deck.matches, floor)}">{deck.matches}</span>
{/snippet}

{#snippet coverageCell(deck: Candidate)}
	<span class="text-muted-foreground tabular-nums">{deck.coverage.toFixed(0)}%</span>
{/snippet}

{#snippet opponentCell(row: Matchup)}
	{@render deckName(row)}
{/snippet}

{#snippet weightCell(row: Matchup)}
	<span class="tabular-nums">{row.weight.toFixed(1)}%</span>
{/snippet}

{#snippet recordCell(row: Matchup)}
	<span class="tabular-nums {row.matches === 0 ? 'text-muted-foreground' : ''}">
		{row.matches === 0
			? m.prepare_never_met()
			: m.matchups_record({ wins: row.wins, losses: row.losses, draws: row.draws })}
	</span>
{/snippet}

{#snippet rawCell(row: Matchup)}
	<span class="text-muted-foreground tabular-nums">
		{row.rawPercentage === null ? '—' : `${row.rawPercentage.toFixed(1)}%`}
	</span>
{/snippet}

{#snippet matchupExpectedCell(row: Matchup)}
	<span class="font-medium tabular-nums {winClass(row.expectedPercentage)}">
		{row.expectedPercentage.toFixed(1)}%
	</span>
{/snippet}

{#snippet effectCell(row: Matchup)}
	<span class="font-semibold tabular-nums {signedClass(row.effect)}">{signed(row.effect)}</span>
{/snippet}

{#snippet cardsCell(row: Matchup)}
	{#if deckReport && row.matches > 0}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- cardsAgainst() resolves the route and appends the opponent as a query string -->
		<a href={cardsAgainst(deckReport.deck, row)} class={CARDS_LINK} aria-label={cardsLabel(row)}>
			<span class="hidden sm:inline">{m.prepare_cards_against()}</span>
			<ExternalLink class="size-3.5" aria-hidden="true" />
		</a>
	{/if}
{/snippet}

{#snippet practiceReport(report: Practice)}
	<div class="grid grid-cols-2 gap-3 sm:grid-cols-5">
		<Stat label={m.practice_games()} value={String(report.games)} sample={recordOf(report)} />
		<Stat label={m.practice_your_rate()} value={`${report.winPercentage.toFixed(1)}%`} />
		{#if report.rated}
			<Stat
				label={m.practice_average()}
				value={`${report.rated.averagePercentage.toFixed(1)}%`}
				sample={m.practice_average_sample()}
			/>
			<Stat
				label={m.practice_margin()}
				value={signed(report.rated.margin)}
				valueClass={signedClass(report.rated.margin)}
				sample={m.practice_margin_sample({
					low: signed(report.rated.marginInterval[0]),
					high: signed(report.rated.marginInterval[1])
				})}
			/>
		{/if}
		<Stat
			label={m.practice_coverage()}
			value={`${report.coverage.toFixed(0)}%`}
			sample={m.practice_coverage_sample()}
		/>
	</div>

	<div class="flex max-w-prose flex-col gap-1.5 text-sm">
		{#if report.rated}
			<p>{marginReading(report)}</p>
		{/if}
		<p class="text-muted-foreground">{m.practice_caveat()}</p>
		{#if report.unratedGames > 0}
			<p class="text-muted-foreground">{m.practice_unrated({ games: report.unratedGames })}</p>
		{/if}
		{#if report.deck}
			<p class="text-muted-foreground">
				{m.practice_deck_tournament({
					deck: report.deck.label,
					matches: report.deck.matches,
					expected: report.deck.expectedPercentage.toFixed(1),
					usual: report.deck.winPercentage.toFixed(1)
				})}
			</p>
		{:else if selected}
			<p class="text-muted-foreground">
				{m.practice_deck_none({ deck: `${selected.leader} · ${selected.base}` })}
			</p>
		{/if}
	</div>

	<section class="flex flex-col gap-2">
		<div class="flex flex-col gap-1">
			<h3 class="text-sm font-semibold">{m.practice_gaps_title()}</h3>
			<p class="max-w-prose text-xs text-muted-foreground">{m.practice_gaps_hint()}</p>
		</div>
		{#if report.practice.length === 0}
			<p class="text-sm text-muted-foreground">{m.practice_no_gaps()}</p>
		{:else}
			<ul class="flex flex-col divide-y divide-border/60">
				{#each report.practice as gap (keyOf(gap))}
					{@render gapRow(gap)}
				{/each}
			</ul>
		{/if}
	</section>

	<section class="flex flex-col gap-2">
		<div class="flex flex-col gap-1">
			<h3 class="text-sm font-semibold">{m.practice_opponents_title()}</h3>
			<p class="max-w-prose text-xs text-muted-foreground">{m.practice_opponents_hint()}</p>
		</div>
		<ul class="flex flex-col divide-y divide-border/60">
			{#each shownOpponents as row (keyOf(row))}
				{@render opponentRow(row)}
			{/each}
		</ul>
		{#if !showAllOpponents && report.opponents.length > OPPONENT_ROWS}
			<div>
				<Button variant="outline" size="sm" onclick={() => (showAllOpponents = true)}>
					{m.prepare_show_all({ count: report.opponents.length })}
				</Button>
			</div>
		{/if}
	</section>
{/snippet}

{#snippet gapRow(gap: PracticeGap)}
	<li class="flex items-center justify-between gap-3 py-2">
		<span class="flex min-w-0 flex-col gap-0.5">
			{@render deckName(gap)}
			<span class="text-xs text-muted-foreground tabular-nums">
				{m.practice_gap_line({
					weight: gap.weight.toFixed(1),
					expected: gap.expectedGames.toFixed(1),
					games: gap.games
				})}
			</span>
		</span>
		{#if gap.averagePercentage !== null}
			<span class="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
				{m.practice_average_short({ average: gap.averagePercentage.toFixed(0) })}
			</span>
		{/if}
	</li>
{/snippet}

{#snippet opponentRow(row: PracticeOpponent)}
	<li class="flex items-center justify-between gap-3 py-2">
		<span class="flex min-w-0 flex-col gap-0.5">
			{@render deckName(row)}
			<span class="text-xs text-muted-foreground tabular-nums">
				{row.averagePercentage === null
					? m.practice_opponent_unrated()
					: m.practice_opponent_line({
							weight: row.weight.toFixed(1),
							average: row.averagePercentage.toFixed(0)
						})}
				{#if row.tournament}
					· {m.practice_tournament({ record: recordOf(row.tournament) })}
				{/if}
			</span>
		</span>
		<span class="flex shrink-0 flex-col items-end gap-0.5">
			<span class="font-medium tabular-nums">
				{recordOf(row)}
			</span>
			{#if row.edge !== null}
				<span
					class="text-xs tabular-nums {row.behind ? 'text-destructive' : signedClass(row.edge)}"
				>
					{m.practice_edge({ edge: signed(row.edge) })}
				</span>
			{/if}
			{#if row.behind}
				<span class="text-xs text-destructive">{m.practice_behind_badge()}</span>
			{/if}
		</span>
	</li>
{/snippet}

<div class="flex flex-col gap-6">
	<PageTitle
		title={m.prepare_title()}
		subtitle={m.prepare_subtitle()}
		back={resolve('/meta')}
		backLabel={m.nav_meta_standings()}
	/>

	<TimeWindows {query} />

	<FilterBar {filters} {query} />

	<MethodLinks
		topics={[
			{ topic: 'relevance', label: m.meta_meta_win_rate() },
			{ topic: 'win', label: m.meta_win_rate() },
			{ topic: 'sample', label: m.method_topic_sample() }
		]}
	/>

	<CoverageNote q={query.param} />

	<!-- The field first: every number below is read against it, and a reader
		 who has not looked at it is reading the scope's field without knowing. -->
	<Card>
		{#snippet header()}
			<div class="flex flex-wrap items-start justify-between gap-2">
				<div class="flex min-w-0 flex-col gap-1">
					<h2 class="text-base font-semibold">{m.prepare_field_title()}</h2>
					<p class="max-w-prose text-xs text-muted-foreground">{m.prepare_field_hint()}</p>
				</div>
				{#if spec}
					<Button variant="outline" size="sm" onclick={() => (spec = null)}>
						{#snippet leadingIcon()}
							<RotateCcw class="size-4" aria-hidden="true" />
						{/snippet}
						{m.prepare_field_reset()}
					</Button>
				{/if}
			</div>
		{/snippet}

		<div class="mb-3 flex flex-col gap-1">
			<div class="w-full max-w-sm">
				<Autocomplete
					single
					selected={countryPicked}
					fetcher={searchCountries}
					getId={(country) => country.value}
					getLabel={(country) => country.label}
					label={m.prepare_field_country()}
					placeholder={fieldCountry ? undefined : m.prepare_field_country_placeholder()}
					onchange={chooseCountry}
				/>
			</div>
			{#if scopeCountry}
				<div class="flex max-w-prose flex-col items-start gap-2 text-xs text-warning">
					<p>{m.prepare_field_country_scoped({ country: scopeCountry })}</p>
					<Button variant="outline" size="sm" onclick={worldMatchups}>
						{m.prepare_field_country_world()}
					</Button>
				</div>
			{:else if report && fieldCountry}
				<p class="max-w-prose text-xs text-muted-foreground">
					{report.source.entries === 0
						? m.prepare_field_country_empty({ country: fieldCountry })
						: m.prepare_field_country_source({
								country: fieldCountry,
								entries: report.source.entries,
								decks: report.source.decks
							})}
				</p>
			{/if}
		</div>

		{#if loading && report === null}
			<div class="flex flex-col gap-2">
				{#each { length: 6 }, row (row)}
					<Skeleton class="h-10 w-full" rounded="md" />
				{/each}
			</div>
		{:else if report}
			<ul class="flex flex-col divide-y divide-border/60">
				{#each report.field as deck (keyOf(deck))}
					<li class="flex items-center justify-between gap-3 py-2">
						<span class="flex min-w-0 flex-col gap-0.5">
							{@render deckName(deck)}
							{#if !deck.known}
								<span class="text-xs text-warning">{m.prepare_field_unknown()}</span>
							{/if}
						</span>
						<span class="flex shrink-0 items-center gap-2">
							{#if Math.abs(givenWeight(deck) - deck.weight) >= 0.1}
								<span class="hidden text-xs text-muted-foreground tabular-nums sm:inline">
									{m.prepare_field_scaled({ weight: deck.weight.toFixed(1) })}
								</span>
							{/if}
							<span class="flex items-center gap-1">
								<input
									type="number"
									min="0"
									max="100"
									step="0.5"
									inputmode="decimal"
									class="h-9 w-20 rounded-md border border-border bg-background px-2 text-right text-sm tabular-nums"
									value={givenWeight(deck)}
									aria-label={m.prepare_field_weight({ deck: deck.label })}
									onchange={(event) => setWeight(deck, Number(event.currentTarget.value))}
								/>
								<span class="text-sm text-muted-foreground">%</span>
							</span>
							<button
								type="button"
								class="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
								aria-label={m.prepare_field_remove({ deck: deck.label })}
								onclick={() => setWeight(deck, 0)}
							>
								<X class="size-4" aria-hidden="true" />
							</button>
						</span>
					</li>
				{/each}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<label class="flex items-center gap-2 text-sm">
						<input
							type="checkbox"
							class="size-4"
							checked={report.rest.included}
							onchange={toggleRest}
						/>
						<span>{m.prepare_field_rest_toggle()}</span>
					</label>
					<span class="text-sm text-muted-foreground tabular-nums">
						{m.prepare_field_rest({ decks: report.rest.decks })} · {report.rest.weight.toFixed(1)}%
					</span>
				</li>
			</ul>

			<div class="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
				<div class="w-full max-w-sm">
					<Autocomplete
						single
						selected={adding}
						fetcher={searchDecks}
						getId={keyOf}
						getLabel={(deck) => deck.label}
						label={m.prepare_field_add()}
						placeholder={m.prepare_field_add_placeholder()}
						onchange={addDeck}
					/>
				</div>
				<span class="text-xs text-muted-foreground tabular-nums">
					{m.prepare_field_total({ total: namedTotal.toFixed(1) })}
				</span>
			</div>

			{#if excluded.length > 0}
				<div class="mt-3 flex flex-wrap items-center gap-2">
					<span class="text-xs text-muted-foreground">{m.prepare_field_excluded()}</span>
					{#each excluded as deck (keyOf(deck))}
						<button
							type="button"
							class="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs hover:bg-muted"
							aria-label={m.prepare_field_restore({ deck: `${deck.leader} · ${deck.base}` })}
							onclick={() => restore(deck)}
						>
							<RotateCcw class="size-3" aria-hidden="true" />
							{deck.leader} · {deck.base}
						</button>
					{/each}
				</div>
			{/if}
		{/if}
	</Card>

	<section class="flex flex-col gap-3">
		<div class="flex flex-col gap-1">
			<h2 class="text-base font-semibold">{m.prepare_ranking_title()}</h2>
			<p class="max-w-prose text-xs text-muted-foreground">{m.prepare_ranking_hint()}</p>
		</div>

		<Table
			columns={RANKING}
			rows={shown}
			rowKey={keyOf}
			loading={loading && report === null}
			error={loadError}
		/>

		<div class="flex flex-wrap gap-2">
			{#if thinCount > 0}
				<Button variant="outline" size="sm" onclick={() => (showThin = !showThin)}>
					{showThin ? m.prepare_hide_thin() : m.prepare_show_thin({ count: thinCount, floor })}
				</Button>
			{/if}
			{#if !showAll && readable.length > ROWS}
				<Button variant="outline" size="sm" onclick={() => (showAll = true)}>
					{m.prepare_show_all({ count: readable.length })}
				</Button>
			{/if}
		</div>
	</section>

	<Card>
		{#snippet header()}
			<div class="flex flex-col gap-1">
				<h2 class="text-base font-semibold">{m.prepare_deck_title()}</h2>
				<p class="max-w-prose text-xs text-muted-foreground">{m.prepare_deck_hint()}</p>
			</div>
		{/snippet}

		<div class="flex flex-col gap-4">
			<div class="w-full max-w-sm">
				<Autocomplete
					single
					selected={picked}
					fetcher={searchAll}
					getId={keyOf}
					getLabel={(deck) => deck.label}
					label={m.prepare_deck_pick()}
					placeholder={m.prepare_field_add_placeholder()}
					onchange={(decks) => choose(decks[0] ?? null)}
				/>
			</div>

			{#if !selected}
				<p class="text-sm text-muted-foreground">{m.prepare_deck_empty()}</p>
			{:else if deckLoading && deckReport === null}
				<Skeleton class="h-40 w-full" rounded="md" />
			{:else if deckMissing}
				<p class="text-sm text-muted-foreground">{m.prepare_deck_missing()}</p>
			{:else if deckReport}
				<div class="flex flex-wrap items-center justify-between gap-3">
					<div class="flex min-w-0 flex-col gap-1">
						{@render deckName(deckReport.deck)}
						<p class="text-sm">
							<span class="font-semibold {winClass(deckReport.deck.expectedPercentage)}">
								{m.prepare_deck_summary({
									expected: deckReport.deck.expectedPercentage.toFixed(1),
									usual: deckReport.deck.winPercentage.toFixed(1)
								})}
							</span>
						</p>
					</div>
					<Button
						variant="outline"
						size="sm"
						href={archetypePath(deckReport.deck.leader, deckReport.deck.base)}
					>
						{#snippet leadingIcon()}
							<ExternalLink class="size-4" aria-hidden="true" />
						{/snippet}
						{m.prepare_open_deck()}
					</Button>
				</div>

				<!-- A list on a phone rather than a table: the effect is the figure the
					 panel exists for, and a seven-column table put it off the side. -->
				<ul class="flex flex-col divide-y divide-border/60 sm:hidden">
					{#each deckReport.matchups as row (keyOf(row))}
						<li class="flex items-center justify-between gap-3 py-2">
							<span class="flex min-w-0 flex-col gap-0.5">
								{@render deckName(row)}
								<span class="text-xs text-muted-foreground tabular-nums">
									{row.weight.toFixed(1)}% ·
									{row.matches === 0
										? m.prepare_never_met()
										: m.matchups_record({ wins: row.wins, losses: row.losses, draws: row.draws })}
								</span>
							</span>
							<span class="flex shrink-0 items-center gap-3">
								<span class="flex flex-col items-end">
									{@render matchupExpectedCell(row)}
									{@render effectCell(row)}
								</span>
								<span class="w-5">{@render cardsCell(row)}</span>
							</span>
						</li>
					{/each}
				</ul>
				<div class="hidden sm:block">
					<Table columns={MATCHUPS} rows={deckReport.matchups} rowKey={keyOf} />
				</div>

				<p class="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground tabular-nums">
					<span>
						{m.prepare_rest_row()} · {deckReport.rest.weight.toFixed(1)}%
					</span>
					<span class={signedClass(deckReport.rest.effect)}>
						{m.prepare_effect()}
						{signed(deckReport.rest.effect)}
					</span>
				</p>
			{/if}
		</div>
	</Card>

	<Card>
		{#snippet header()}
			<div class="flex flex-col gap-1">
				<h2 class="text-base font-semibold">{m.practice_title()}</h2>
				<p class="max-w-prose text-xs text-muted-foreground">{m.practice_hint()}</p>
			</div>
		{/snippet}

		<div class="flex flex-col gap-4">
			<div class="flex flex-wrap items-center gap-2">
				<label
					class="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-sm font-medium focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring hover:bg-muted"
				>
					<Upload class="size-4" aria-hidden="true" />
					{practiceCsv ? m.practice_replace() : m.practice_upload()}
					<input type="file" accept=".csv,text/csv" class="sr-only" onchange={readExport} />
				</label>
				{#if practiceCsv}
					<span class="max-w-48 truncate text-xs text-muted-foreground" title={practiceFile}>
						{practiceFile}
					</span>
					<Button variant="ghost" size="sm" onclick={clearPractice}>
						{#snippet leadingIcon()}
							<X class="size-4" aria-hidden="true" />
						{/snippet}
						{m.practice_clear()}
					</Button>
				{/if}
			</div>

			<p class="max-w-prose text-xs text-muted-foreground">
				{selected
					? m.practice_deck_chosen({ deck: `${selected.leader} · ${selected.base}` })
					: m.practice_deck_hint()}
			</p>

			{#if practiceFailure}
				<p class="text-sm text-destructive">{practiceFailure}</p>
			{:else if practiceLoading && practice === null}
				<Skeleton class="h-40 w-full" rounded="md" />
			{:else if practice}
				{@render practiceReport(practice)}
			{/if}
		</div>
	</Card>
</div>
