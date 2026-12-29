<script lang="ts">
	import { heatStyle } from '$lib/heat';
	import {
		DIMENSION_LABELS,
		METRIC_LABELS,
		metricText,
		type ExploreReport,
		type ExploreRow
	} from '$lib/explore';
	import Meter from '$lib/components/common/Meter.svelte';
	import Table, { type Column } from '$lib/components/common/Table.svelte';
	import type { EmptyAction } from '$lib/components/common/StateMessage.svelte';
	import type { ExploreDimension, ExploreMetric } from '$shared/explore';
	import type { ListFilter, ListSort } from '$shared/list_query';
	import GroupName from './GroupName.svelte';

	/** One dimension, every figure. */
	interface Props {
		report: ExploreReport | null;
		dimension: ExploreDimension;
		loading: boolean;
		error: boolean;
		sort: ListSort[];
		onsort: (metric: string) => void;
		onnarrow: (filters: ListFilter[]) => void;
		emptyAction?: EmptyAction;
	}

	let { report, dimension, loading, error, sort, onsort, onnarrow, emptyAction }: Props = $props();

	const rows = $derived(report?.rows ?? []);
	const peakShare = $derived(Math.max(0, ...rows.map((row) => row.share)));
	/** A cut is made against a room: per opponent there is none, and the column would be dashes. */
	const hasCut = $derived(rows.some((row) => row.conversionLift !== null));

	const figure = (key: ExploreMetric, cell: Column<ExploreRow>['cell']): Column<ExploreRow> => ({
		key,
		header: METRIC_LABELS[key](),
		cell,
		sortField: key,
		align: 'right'
	});

	const columns: Column<ExploreRow>[] = $derived([
		{ key: 'group', header: DIMENSION_LABELS[dimension](), cell: groupCell },
		figure('share', shareCell),
		figure('winPercentage', winCell),
		...(hasCut ? [figure('conversionLift', cutCell)] : []),
		figure('entries', entriesCell),
		figure('matches', matchesCell),
		figure('matchWinPercentage', matchWinCell),
		figure('top8', top8Cell),
		figure('titles', titlesCell),
		...(dimension === 'player' ? [] : [figure('players', playersCell)]),
		figure('tournaments', tournamentsCell)
	]);

	const record = ({ wins, losses, draws }: ExploreRow) =>
		draws > 0 ? `${wins}-${losses}-${draws}` : `${wins}-${losses}`;
</script>

{#snippet groupCell(row: ExploreRow)}
	<span class="block w-44 sm:w-72">
		<GroupName {dimension} group={row} {onnarrow} />
	</span>
{/snippet}

{#snippet shareCell(row: ExploreRow)}
	<span class="ml-auto flex w-16 flex-col items-end gap-1 tabular-nums sm:w-20">
		<span class="font-semibold">{metricText('share', row.share)}</span>
		<Meter value={row.share} peak={peakShare} class="h-1 w-full" />
	</span>
{/snippet}

{#snippet winCell(row: ExploreRow)}
	<span
		class="inline-block min-w-16 rounded px-2 py-1 font-semibold tabular-nums"
		style={row.winPercentage === null ? '' : heatStyle(row.winPercentage)}
		title="{METRIC_LABELS.rawWinPercentage()}: {metricText(
			'rawWinPercentage',
			row.rawWinPercentage
		)} · {record(row)}"
	>
		{metricText('winPercentage', row.winPercentage)}
	</span>
{/snippet}

{#snippet cutCell(row: ExploreRow)}
	<span class="tabular-nums">{metricText('conversionLift', row.conversionLift)}</span>
{/snippet}
{#snippet entriesCell(row: ExploreRow)}
	<span class="tabular-nums">{metricText('entries', row.entries)}</span>
{/snippet}
{#snippet matchesCell(row: ExploreRow)}
	<span class="tabular-nums" title={record(row)}>{metricText('matches', row.matches)}</span>
{/snippet}
{#snippet matchWinCell(row: ExploreRow)}
	<span class="tabular-nums">{metricText('matchWinPercentage', row.matchWinPercentage)}</span>
{/snippet}
{#snippet top8Cell(row: ExploreRow)}
	<span class="tabular-nums">{metricText('top8', row.top8)}</span>
{/snippet}
{#snippet titlesCell(row: ExploreRow)}
	<span class="tabular-nums">{metricText('titles', row.titles)}</span>
{/snippet}
{#snippet playersCell(row: ExploreRow)}
	<span class="tabular-nums">{metricText('players', row.players)}</span>
{/snippet}
{#snippet tournamentsCell(row: ExploreRow)}
	<span class="tabular-nums">{metricText('tournaments', row.tournaments)}</span>
{/snippet}

<Table
	{columns}
	{rows}
	rowKey={(row) => row.key}
	{loading}
	{error}
	{sort}
	onSort={onsort}
	{emptyAction}
	scrollKey="explore"
	fit
/>
