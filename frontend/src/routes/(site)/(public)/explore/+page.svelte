<script lang="ts">
	import { untrack } from 'svelte';
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '$lib/services/client';
	import { m } from '$lib/paraglide/messages';
	import { cardFilters, searchBases, searchLeaders, searchPlayers } from '$lib/card-filters';
	import { cardArtState } from '$lib/cards.svelte';
	import {
		DIMENSION_LABELS,
		METRIC_LABELS,
		groupName,
		metricText,
		type ExploreReport
	} from '$lib/explore';
	import Button from '$lib/components/common/Button.svelte';
	import CsvButton from '$lib/components/common/CsvButton.svelte';
	import FilterBar from '$lib/components/common/FilterBar.svelte';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import Select from '$lib/components/common/Select.svelte';
	import Skeleton from '$lib/components/common/Skeleton.svelte';
	import StateMessage from '$lib/components/common/StateMessage.svelte';
	import ExploreChart from '$lib/components/explore/ExploreChart.svelte';
	import ExplorePivot from '$lib/components/explore/ExplorePivot.svelte';
	import ExploreTable from '$lib/components/explore/ExploreTable.svelte';
	import {
		DEFAULT_VIEW,
		NEXT_ROWS,
		PRESETS,
		type ExploreView
	} from '$lib/components/explore/presets';
	import type { CsvColumn } from '$lib/csv';
	import { createScopedListQuery, deckFilters } from '$lib/facets.svelte';
	import { clearFiltersAction, type FilterDescriptor } from '$lib/list-query.svelte';
	import { track } from '$lib/usage';
	import { formatCount } from '$lib/utils';
	import {
		EXPLORE_COLUMNS,
		EXPLORE_DEFAULT_ROWS,
		EXPLORE_DIMENSIONS,
		EXPLORE_METRICS,
		EXPLORE_ROW_LIMIT,
		OPPONENT_DIMENSIONS,
		type ExploreDimension,
		type ExploreMetric
	} from '$shared/explore';
	import type { ListFilter } from '$shared/list_query';

	type Row = ExploreReport['rows'][number];

	/**
	 * The archive, cut by any two things it knows.
	 *
	 * Every other page answers a question somebody already asked. This one is for the rest:
	 * what goes on the rows, what on the columns, which figure in the cells. All of it is in
	 * the address, so an answer can be sent to somebody.
	 */
	const scoped = createScopedListQuery();
	const query = scoped.query;
	const ready = $derived(scoped.ready);

	const filters: FilterDescriptor[] = $derived([
		...deckFilters(query),
		...cardFilters(),
		{
			field: 'oppLeader',
			label: m.explore_opponent_leader(),
			chip: (deck) => m.explore_chip_against({ deck }),
			type: 'autocomplete',
			fetch: searchLeaders
		},
		{
			field: 'oppBase',
			label: m.explore_opponent_base(),
			chip: (deck) => m.explore_chip_against({ deck }),
			type: 'autocomplete',
			fetch: searchBases
		},
		{
			field: 'playerName',
			label: m.explore_player(),
			type: 'autocomplete',
			fetch: searchPlayers
		}
	]);
	const clearFilters = $derived(clearFiltersAction(filters, query, m.filters_clear()));

	const view: ExploreView = $derived.by(() => {
		const params = page.url.searchParams;
		const rows = oneOf(EXPLORE_DIMENSIONS, params.get('rows')) ?? DEFAULT_VIEW.rows;
		const columns = oneOf(EXPLORE_COLUMNS, params.get('columns'));
		const minimum = Number(params.get('min'));
		return {
			rows,
			columns: columns === rows ? null : columns,
			value: oneOf(EXPLORE_METRICS, params.get('value')) ?? DEFAULT_VIEW.value,
			sort: oneOf(EXPLORE_METRICS, params.get('sort')),
			direction: params.get('dir') === 'asc' ? 'asc' : 'desc',
			minMatches: Number.isInteger(minimum) && minimum > 0 ? minimum : 0
		};
	});

	function oneOf<T extends string>(allowed: readonly T[], value: string | null): T | null {
		return allowed.find((candidate) => candidate === value) ?? null;
	}

	/** Writes the view in the address, leaving out what the page would assume anyway. */
	function show(change: Partial<ExploreView>) {
		const next = { ...view, ...change };
		const written: Record<string, string | null> = {
			rows: next.rows === DEFAULT_VIEW.rows ? null : next.rows,
			columns: next.columns === next.rows ? null : next.columns,
			value: next.value === DEFAULT_VIEW.value ? null : next.value,
			sort: next.sort,
			dir: next.sort && next.direction === 'asc' ? 'asc' : null,
			min: next.minMatches > 0 ? String(next.minMatches) : null
		};
		track('explore', { detail: [next.rows, next.columns].filter(Boolean).join(' × ') });
		// The bar writes its own part of the address without a navigation, so the live one is read.
		const url = new URL(window.location.href);
		for (const [name, value] of Object.entries(written)) {
			if (value === null) url.searchParams.delete(name);
			else url.searchParams.set(name, value);
		}
		limit = EXPLORE_DEFAULT_ROWS;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current URL with its search params changed, not a route to resolve
		goto(url, { keepFocus: true, noScroll: true, replaceState: true });
	}

	/** Descending, ascending, then back to the order the rows have on their own. */
	function sortBy(field: string) {
		const metric = oneOf(EXPLORE_METRICS, field);
		if (!metric) return;
		if (view.sort !== metric) show({ sort: metric, direction: 'desc' });
		else if (view.direction === 'desc') show({ direction: 'asc' });
		else show({ sort: null, direction: 'desc' });
	}

	/** One row becomes a filter, and the rows move on to what there is to see inside it. */
	function narrow(added: ListFilter[]) {
		for (const filter of added) query.set(filter.field, filter.operator, filter.value);
		const rows = view.columns === NEXT_ROWS[view.rows] ? 'opponent' : NEXT_ROWS[view.rows];
		show({ rows, sort: null, minMatches: 0 });
	}

	let limit = $state(EXPLORE_DEFAULT_ROWS);
	let answer = $state.raw<{ report: ExploreReport; view: ExploreView } | null>(null);
	let loading = $state(true);
	let failed = $state(false);

	$effect(() => {
		cardArtState.load();
	});

	$effect(() => {
		const asked = view;
		const request = {
			q: query.param,
			rows: asked.rows,
			columns: asked.columns ?? undefined,
			sort: asked.sort ?? undefined,
			direction: asked.sort ? asked.direction : undefined,
			minMatches: asked.minMatches || undefined,
			limit
		};
		if (!ready) return;

		let current = true;
		untrack(() => (loading = true));
		api
			.request('explore.explore.index', { query: request })
			.safe()
			.then(([result, error]) => {
				// A slower answer to an earlier question must not replace this one.
				if (!current) return;
				loading = false;
				failed = Boolean(error);
				answer = error ? null : { report: result.data, view: asked };
			});
		return () => {
			current = false;
		};
	});

	/** Drawn as it was asked: the controls may already be one question ahead. */
	const report = $derived(answer?.report ?? null);
	const drawn = $derived(answer?.view ?? view);

	const dimensionOption = (id: ExploreDimension) => ({ value: id, label: DIMENSION_LABELS[id]() });
	const NO_COLUMNS = '';
	const rowOptions = EXPLORE_DIMENSIONS.map(dimensionOption);
	const columnOptions = $derived([
		{ value: NO_COLUMNS, label: m.explore_no_columns() },
		...EXPLORE_COLUMNS.filter((id) => id !== view.rows).map(dimensionOption)
	]);
	const againstOpponents = $derived(
		OPPONENT_DIMENSIONS.includes(view.rows) ||
			(view.columns !== null && OPPONENT_DIMENSIONS.includes(view.columns))
	);
	const valueOptions = $derived(
		EXPLORE_METRICS.filter((id) => id !== 'conversionLift' || !againstOpponents).map((id) => ({
			value: id,
			label: METRIC_LABELS[id]()
		}))
	);

	const MINIMUMS = [0, 10, 30, 100, 300, 1000];
	const minimumOptions = MINIMUMS.map((count) => ({
		value: String(count),
		label: count === 0 ? m.explore_min_any() : formatCount(count)
	}));

	/** A card can only be a row, so there is nothing to swap it with. */
	const rowAsColumn = $derived(oneOf(EXPLORE_COLUMNS, view.rows));
	const canSwap = $derived(view.columns !== null && rowAsColumn !== null);

	function swap() {
		if (view.columns) show({ rows: view.columns, columns: rowAsColumn, sort: null });
	}

	const isShown = (preset: ExploreView) =>
		preset.rows === view.rows &&
		preset.columns === view.columns &&
		preset.sort === view.sort &&
		preset.minMatches === view.minMatches &&
		(preset.columns === null || preset.value === view.value);

	/** The table on screen: every figure without columns, one figure per column with them. */
	const csvColumns: CsvColumn<Row>[] = $derived.by(() => {
		const { rows, columns, value } = drawn;
		const named: CsvColumn<Row> = {
			label: DIMENSION_LABELS[rows](),
			value: (row) => groupName(rows, row)
		};
		if (!columns || !report) {
			return [
				named,
				...EXPLORE_METRICS.map((metric) => ({
					label: METRIC_LABELS[metric](),
					value: (row: Row) => row[metric]
				}))
			];
		}
		return [
			named,
			{ label: m.explore_total(), value: (row) => row[value] },
			...report.columns.map((column, index) => ({
				label: groupName(columns, column),
				value: (row: Row) => row.cells[index]?.[value]
			}))
		];
	});

	const help = $derived([
		{ label: m.explore_help_axes_label(), note: m.explore_help_axes() },
		{ label: m.explore_help_share_label(), note: m.explore_help_share() },
		{ label: m.explore_help_win_label(), note: m.explore_help_win(), topic: 'win' as const },
		{ label: m.explore_help_cards_label(), note: m.explore_help_cards() },
		{ label: m.explore_help_narrow_label(), note: m.explore_help_narrow() }
	]);
</script>

<div class="flex flex-col gap-5">
	<PageTitle title={m.nav_explore()} {help}>
		{#snippet actions()}
			<CsvButton
				filename="{DIMENSION_LABELS[drawn.rows]()} {drawn.columns
					? DIMENSION_LABELS[drawn.columns]()
					: ''}"
				columns={csvColumns}
				rows={report?.rows ?? []}
			/>
		{/snippet}
	</PageTitle>

	<FilterBar {filters} {query}>
		{#snippet aside()}
			{#if report}
				{m.explore_scope({
					entries: metricText('entries', report.total.entries),
					matches: metricText('matches', report.total.matches),
					tournaments: metricText('tournaments', report.total.tournaments)
				})}
			{/if}
		{/snippet}
	</FilterBar>

	<section class="flex flex-col gap-2" aria-label={m.explore_presets()}>
		<div
			class="-mx-4 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden"
		>
			{#each PRESETS as preset (preset.label)}
				{@const shown = isShown(preset.view)}
				<button
					type="button"
					aria-pressed={shown}
					class="h-9 shrink-0 rounded-full border px-3 text-sm whitespace-nowrap transition-colors sm:h-8 {shown
						? 'border-primary bg-primary/10 text-foreground'
						: 'border-border text-muted-foreground hover:border-muted-foreground/50 hover:text-foreground'}"
					onclick={() => show(preset.view)}
				>
					{preset.label()}
				</button>
			{/each}
		</div>
	</section>

	<div class="flex flex-wrap items-center gap-2">
		<Select
			label={m.explore_rows()}
			options={rowOptions}
			value={view.rows}
			onchange={(id) => show({ rows: id as ExploreDimension, sort: null })}
		/>
		<Select
			label={m.explore_columns()}
			options={columnOptions}
			value={view.columns ?? NO_COLUMNS}
			onchange={(id) => show({ columns: oneOf(EXPLORE_COLUMNS, id) })}
		/>
		{#if canSwap}
			<Button
				variant="outline"
				size="icon"
				aria-label={m.explore_swap()}
				title={m.explore_swap()}
				onclick={swap}
			>
				<ArrowLeftRight class="size-4" aria-hidden="true" />
			</Button>
		{/if}
		{#if view.columns}
			<Select
				label={m.explore_value()}
				options={valueOptions}
				value={view.value}
				onchange={(id) => show({ value: id as ExploreMetric })}
			/>
		{/if}
		<Select
			label={m.explore_min()}
			options={minimumOptions}
			value={String(view.minMatches)}
			onchange={(count) => show({ minMatches: Number(count) })}
		/>
	</div>

	{#if report && report.rows.length > 0}
		<ExploreChart {report} view={drawn} onvalue={(value) => show({ value })} />
	{/if}

	<div
		class="flex min-w-0 flex-col gap-3 transition-opacity {loading && report ? 'opacity-60' : ''}"
	>
		{#if !drawn.columns}
			<ExploreTable
				{report}
				dimension={drawn.rows}
				loading={loading && !report}
				error={failed}
				sort={view.sort ? [{ field: view.sort, direction: view.direction }] : []}
				onsort={sortBy}
				onnarrow={narrow}
				emptyAction={clearFilters}
			/>
		{:else if report && report.rows.length > 0}
			<ExplorePivot
				{report}
				rowDimension={drawn.rows}
				columnDimension={drawn.columns}
				metric={drawn.value}
				onnarrow={narrow}
			/>
		{:else if loading}
			<Skeleton class="h-96 w-full rounded-lg" />
		{:else}
			<div class="rounded-lg border border-border bg-card px-4 py-8 text-muted-foreground">
				<StateMessage state={failed ? 'error' : 'empty'} emptyAction={clearFilters} />
			</div>
		{/if}

		{#if report && report.rowCount > report.rows.length}
			<div class="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
				{m.explore_shown({
					shown: formatCount(report.rows.length),
					total: formatCount(report.rowCount)
				})}
				{#if limit < EXPLORE_ROW_LIMIT}
					<Button variant="outline" size="sm" onclick={() => (limit = EXPLORE_ROW_LIMIT)}>
						{m.explore_show_more({
							count: formatCount(Math.min(EXPLORE_ROW_LIMIT, report.rowCount))
						})}
					</Button>
				{/if}
			</div>
		{/if}
	</div>
</div>
