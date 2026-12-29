<script lang="ts">
	import { untrack } from 'svelte';
	import Grid3x3 from '@lucide/svelte/icons/grid-3x3';
	import Group from '@lucide/svelte/icons/group';
	import UserRound from '@lucide/svelte/icons/user-round';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { archetypePath } from '$lib/archetype';
	import type { CsvColumn } from '$lib/csv';
	import { deckId, deckOptions, type DeckOption } from '$lib/deck-options';
	import { deckFilters, createScopedListQuery } from '$lib/facets.svelte';
	import { createServerSeed } from '$lib/ssr';
	import { createCompact } from '$lib/viewport.svelte';
	import BiasNotice from '$lib/components/common/BiasNotice.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import CoverageNote from '$lib/components/common/CoverageNote.svelte';
	import CsvButton from '$lib/components/common/CsvButton.svelte';
	import DeckPicker from '$lib/components/common/DeckPicker.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import OptionList from '$lib/components/common/OptionList.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Popover from '$lib/components/common/Popover.svelte';
	import Segmented from '$lib/components/common/Segmented.svelte';
	import Select from '$lib/components/common/Select.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import MatchupList from '$lib/components/meta/MatchupList.svelte';
	import MatchupMatrix, { type MatrixFigure } from '$lib/components/meta/MatchupMatrix.svelte';
	import { PLACEMENT_FIELD } from '$shared/list_query';
	import {
		DEFAULT_META_DIMENSION,
		isMetaDimension,
		MATRIX_LIMIT,
		META_DIMENSIONS,
		type MetaDimension
	} from '$shared/meta';
	import type { Registry } from '$api-registry/schema';
	import type { PageProps } from './$types';

	type Report = Registry['meta.meta.matchups']['types']['response']['data'];
	type Matchup = Registry['meta.meta.deck_matchups']['types']['response']['data'][number];

	let { data }: PageProps = $props();

	/* Seeded from the server; see the meta page for why the read is untracked. */
	const server = untrack(() => data);

	let report = $state<Report | null>(server.report);
	let loading = $state(server.report === null);
	let loadError = $state(false);

	const seed = createServerSeed(server.report === null ? null : server.q);

	// Not destructured: spreading an object with a getter reads it once and
	// copies the value, so `ready` would have been frozen at false.
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);
	const filters = $derived(deckFilters(query));

	/** The ceiling on placement in force, for the warning that goes with it. */
	const placementCut = $derived.by(() => {
		const value = query.valueOf(PLACEMENT_FIELD);
		const cut = Number(Array.isArray(value) ? value[0] : value);
		return Number.isFinite(cut) && cut > 0 ? cut : null;
	});

	/** Everything about how the page is read lives in the address, so a reading is a link. */
	const param = (name: string) => page.url.searchParams.get(name) ?? '';

	function setParams(changes: Record<string, string | null>) {
		// Built from the address bar, not from `page.url`: the filters are written
		// with replaceState, which produces no navigation. See bindQueryToUrl.
		const url = new URL(window.location.href);
		for (const [name, value] of Object.entries(changes)) {
			if (value === null) url.searchParams.delete(name);
			else url.searchParams.set(name, value);
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with some search params changed, not a route to resolve
		goto(url, { replaceState: true, keepFocus: true, noScroll: true });
	}

	/**
	 * A phone opens on one deck, a wide screen on the matrix: three columns of a grid
	 * at a time answer nothing, and "what beats what I play" is one row of it anyway.
	 */
	const compact = createCompact();
	const view = $derived.by((): 'matrix' | 'deck' => {
		const asked = param('view');
		if (asked === 'matrix' || asked === 'deck') return asked;
		return param('deck') !== '' || compact.current ? 'deck' : 'matrix';
	});

	const dimension = $derived.by((): MetaDimension => {
		const value = param('dimension');
		return isMetaDimension(value) ? value : DEFAULT_META_DIMENSION;
	});

	/**
	 * What was recorded comes first. The expectation pulls a 3-7 back towards fifty, and
	 * somebody getting ready for an event reads that as a matchup that needs no work.
	 */
	const FIGURES: MatrixFigure[] = ['game', 'match', 'expected'];
	const DEFAULT_FIGURE = FIGURES[0];
	const figure = $derived(FIGURES.find((id) => id === param('figure')) ?? DEFAULT_FIGURE);

	const SIZES = [MATRIX_LIMIT, 25, 15];
	const size = $derived(SIZES.find((count) => String(count) === param('size')) ?? SIZES[0]);

	const viewSegments = $derived([
		{ id: 'matrix', label: m.matchups_view_grid(), icon: Grid3x3 },
		{ id: 'deck', label: m.matchups_view_list(), icon: UserRound }
	]);

	const DIMENSION_LABELS: Record<MetaDimension, () => string> = {
		leaderBase: m.meta_axis_leader_base,
		leader: m.meta_axis_leader,
		base: m.meta_axis_base,
		aspect: m.meta_axis_aspect,
		leaderAspects: m.meta_axis_leader_aspects,
		set: m.meta_axis_set
	};
	const dimensionOptions = $derived(
		META_DIMENSIONS.map((id) => ({ value: id, label: DIMENSION_LABELS[id]() }))
	);
	const figureOptions = $derived([
		{ value: 'game', label: m.matchups_figure_game() },
		{ value: 'match', label: m.matchups_figure_match() },
		{ value: 'expected', label: m.matchups_figure_expected() }
	]);
	const sizeOptions = $derived(
		SIZES.map((count) => ({ value: String(count), label: m.matchups_size_top({ count }) }))
	);

	const help = $derived([
		{
			label: m.matchups_help_read(),
			note: m.matchups_help_read_note(),
			topic: 'matchups' as const
		},
		{ label: m.matchups_help_pale(), note: m.matchups_help_pale_note() },
		{
			label: m.matchups_help_expected(),
			note: m.matchups_help_expected_note(),
			topic: 'win' as const
		},
		{ label: m.matchups_help_mirror(), note: m.matchups_help_mirror_note() }
	]);

	$effect(() => {
		const axis = dimension;
		if (!ready || view !== 'matrix') return;
		// Skipped while the server's answer still stands; see createServerSeed - which
		// answered for the default axis and for no other. `report` is not read here: it
		// is what the load writes, and reading it asked for the same grid for ever.
		if (axis === DEFAULT_META_DIMENSION && seed.covers(query.param)) return;
		void loadMatrix(query.param, axis);
	});

	async function loadMatrix(q: string, axis: MetaDimension) {
		loading = true;
		const [result, error] = await api
			.request('meta.meta.matchups', { query: { q, dimension: axis, limit: MATRIX_LIMIT } })
			.safe();
		// The reader has moved on, and this answer would cover the one they asked for since.
		if (q !== query.param || axis !== dimension) return;
		loading = false;
		loadError = Boolean(error);
		if (!error) report = result.data;
	}

	const everyDeck = $derived((report?.archetypes ?? []).map((_, index) => index));
	const columns = $derived(everyDeck.slice(0, size));

	/** The decks kept as rows, by their id: a reader torn between three compares three. */
	const chosenRows = $derived(param('rows').split(',').filter(Boolean));
	const rows = $derived.by(() => {
		const chosen = everyDeck.filter((index) => {
			const deck = report?.archetypes[index];
			return deck !== undefined && chosenRows.includes(deckId(deck));
		});
		return chosen.length > 0 ? chosen : columns;
	});
	const rowOptions = $derived(
		(report?.archetypes ?? []).map((deck) => ({ value: deckId(deck), label: deck.label }))
	);

	/**
	 * The matrix as a file, one row per pair that met: a grid of percentages is for
	 * reading, a long table is for a spreadsheet.
	 */
	type CsvRow = {
		player: Report['archetypes'][number];
		opponent: Report['archetypes'][number];
		cell: Report['cells'][number];
	};
	const csvRows = $derived.by(() => {
		const pairs: CsvRow[] = [];
		for (const cell of report?.cells ?? []) {
			const player = report?.archetypes[cell.player];
			const opponent = report?.archetypes[cell.opponent];
			if (player && opponent) pairs.push({ player, opponent, cell });
		}
		return pairs;
	});
	const CSV_COLUMNS: CsvColumn<CsvRow>[] = [
		{ label: m.csv_leader(), value: (row) => row.player.leader },
		{ label: m.csv_base(), value: (row) => row.player.base },
		{ label: m.csv_opponent_leader(), value: (row) => row.opponent.leader },
		{ label: m.csv_opponent_base(), value: (row) => row.opponent.base },
		{ label: m.csv_matches(), value: (row) => row.cell.matches },
		{ label: m.csv_wins(), value: (row) => row.cell.wins },
		{ label: m.csv_losses(), value: (row) => row.cell.losses },
		{ label: m.csv_draws(), value: (row) => row.cell.draws },
		{ label: m.csv_win(), value: (row) => row.cell.winPercentage },
		{ label: m.csv_expected(), value: (row) => row.cell.expected },
		{ label: m.csv_games(), value: (row) => row.cell.games },
		{ label: m.csv_matches_win(), value: (row) => row.cell.matchWinPercentage }
	];

	// Raw: the load below compares it by identity, which a deep proxy would break.
	let deck = $state.raw<DeckOption | null>(null);
	let matchups = $state<Matchup[] | null>(null);
	let deckError = $state(false);

	$effect(() => {
		if (!ready || view !== 'deck') return;
		void loadDeck(query.param, param('deck'));
	});

	/** The deck in the address, or the one most people face: a page never opens empty. */
	async function loadDeck(q: string, id: string) {
		const decks = await deckOptions(q);
		const wanted = decks.find((option) => deckId(option) === id) ?? decks[0] ?? null;
		deck = wanted;
		matchups = null;
		if (!wanted) {
			matchups = [];
			return;
		}

		const [result, error] = await api
			.request('meta.meta.deck_matchups', {
				query: { q, leader: wanted.leader, base: wanted.base }
			})
			.safe();
		if (deck !== wanted) return;
		deckError = Boolean(error);
		matchups = error
			? []
			: result.data.filter((row) => row.leader !== wanted.leader || row.base !== wanted.base);
	}

	const opponentHref = (row: { leader: string; base: string }) => {
		const url = new URL(page.url);
		url.searchParams.set('deck', deckId(row));
		return `${url.pathname}${url.search}`;
	};
</script>

<div class="flex flex-col gap-4">
	<PageTitle title={m.matchups_title()} {help} />

	<FilterBar {filters} {query} windows>
		{#snippet aside()}
			<CoverageNote q={query.param} />
		{/snippet}
	</FilterBar>

	<div class="flex flex-wrap items-center gap-2">
		<Segmented
			label={m.matchups_view()}
			segments={viewSegments}
			value={view}
			onchange={(id) => setParams({ view: id })}
		/>
		{#if view === 'matrix'}
			<Select
				label={m.meta_axis_label()}
				icon={Group}
				showLabel={false}
				options={dimensionOptions}
				value={dimension}
				onchange={(id) =>
					setParams({ dimension: id === DEFAULT_META_DIMENSION ? null : id, rows: null })}
			/>
			<Select
				label={m.matchups_size()}
				showLabel={false}
				options={sizeOptions}
				value={String(size)}
				onchange={(count) => setParams({ size: count === String(SIZES[0]) ? null : count })}
			/>
			<Popover title={m.matchups_rows()} class="w-80">
				{#snippet trigger({ open, toggle })}
					<button
						type="button"
						class="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-sm font-medium hover:border-muted-foreground/50 sm:h-9"
						aria-expanded={open}
						onclick={toggle}
					>
						{chosenRows.length > 0
							? m.matchups_rows_some({ count: chosenRows.length })
							: m.matchups_rows()}
					</button>
				{/snippet}
				<OptionList
					multiple
					options={rowOptions}
					selected={chosenRows}
					anyLabel={m.matchups_rows_any()}
					onpick={(ids) => setParams({ rows: ids.length > 0 ? ids.join(',') : null })}
				/>
			</Popover>
			<Select
				label={m.matchups_figure()}
				options={figureOptions}
				value={figure}
				onchange={(id) => setParams({ figure: id === DEFAULT_FIGURE ? null : id })}
			/>
			<div class="ml-auto hidden sm:block">
				<CsvButton filename="matchups" columns={CSV_COLUMNS} rows={csvRows} />
			</div>
		{/if}
	</div>

	<BiasNotice cut={placementCut} />

	{#if view === 'matrix'}
		{#if loadError}
			<p class="text-destructive"><StateMessage state="error" /></p>
		{:else if !report}
			<Skeleton class="h-128 w-full" rounded="md" />
		{:else if report.archetypes.length === 0}
			<p class="py-6 text-muted-foreground"><StateMessage state="empty" /></p>
		{:else}
			<div class="transition-opacity {loading ? 'opacity-50' : ''}" aria-busy={loading}>
				<MatchupMatrix {report} {rows} {columns} {figure} />
			</div>
		{/if}
	{:else}
		<div class="flex flex-wrap items-center justify-between gap-3">
			<DeckPicker
				label={m.matchups_pick_deck()}
				q={query.param}
				value={deck}
				onchange={(next) => setParams({ deck: next ? deckId(next) : null, view: 'deck' })}
			/>
			{#if deck}
				<Button variant="outline" size="sm" href={archetypePath(deck.leader, deck.base)}>
					{m.matchups_open_deck()}
				</Button>
			{/if}
		</div>
		{#if deckError}
			<p class="text-destructive"><StateMessage state="error" /></p>
		{:else if matchups === null}
			<Skeleton class="h-128 w-full" rounded="md" />
		{:else}
			<MatchupList {matchups} limit={30} href={opponentHref} />
		{/if}
	{/if}
</div>
