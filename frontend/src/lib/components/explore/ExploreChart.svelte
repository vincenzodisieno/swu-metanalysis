<script lang="ts">
	import { m } from '$lib/paraglide/messages';
	import { localDate, dayMonth } from '$lib/chart';
	import { METRIC_LABELS, groupName, metricText, type ExploreReport } from '$lib/explore';
	import Select from '$lib/components/common/Select.svelte';
	import TrendChart from '$lib/components/common/TrendChart.svelte';
	import TrendLines, { type TrendLine } from '$lib/components/meta/TrendLines.svelte';
	import {
		EXPLORE_METRICS,
		ORDERED_DIMENSIONS,
		type ExploreDimension,
		type ExploreMetric
	} from '$shared/explore';
	import type { ExploreView } from './presets';

	/**
	 * The picture of the answer, where it has one: a figure along time, sets or bands, or the
	 * first decks of a grid month by month. Anything else is a table and draws nothing.
	 */
	interface Props {
		report: ExploreReport;
		view: ExploreView;
		onvalue: (metric: ExploreMetric) => void;
	}

	let { report, view, onvalue }: Props = $props();

	const TIMES: readonly ExploreDimension[] = ['month', 'week'];
	const DECKS: readonly ExploreDimension[] = ['deck', 'leader', 'base'];
	/** Two points are a segment and one is a dot: neither is a trend. */
	const FEWEST_POINTS = 3;
	const MOST_LINES = 6;
	const EVEN = 50;

	const isRate = $derived(view.value.endsWith('Percentage'));
	const format = (value: number) => metricText(view.value, value);

	/** Oldest first, whatever order the table is in. */
	const alongRows = $derived(
		!view.columns && !view.sort && ORDERED_DIMENSIONS.includes(view.rows)
			? report.rows.filter((row) => row.label !== '')
			: []
	);

	const lines: TrendLine[] = $derived.by(() => {
		if (!view.columns || !TIMES.includes(view.columns) || !DECKS.includes(view.rows)) return [];
		return report.rows.slice(0, MOST_LINES).map((row) => ({
			id: row.key,
			leader: row.leader,
			base: row.base,
			aspect: row.aspect,
			values: row.cells.map((cell) => cell?.[view.value] ?? (isRate ? null : 0))
		}));
	});

	const dayOf = (code: string) => (code.length === 7 ? `${code}-01` : code);
	const periods = $derived(report.columns.map((column) => dayOf(column.label)));
	const nameOf = (dimension: ExploreDimension, code: string) =>
		groupName(dimension, { key: '', label: code, leader: '', base: '', aspect: '', id: null });

	function periodName(day: string): string {
		if (view.columns === 'month') return nameOf('month', day.slice(0, 7));
		const start = localDate(day);
		return m.explore_week_of({ date: start ? dayMonth(start) : day });
	}
	const tickName = (day: string) =>
		view.columns === 'month' ? nameOf('month', day.slice(0, 7)) : nameOf('week', day);

	const metricOptions = EXPLORE_METRICS.map((id) => ({ value: id, label: METRIC_LABELS[id]() }));
</script>

{#if alongRows.length >= FEWEST_POINTS}
	<section class="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:p-4">
		<Select
			label={m.explore_value()}
			options={metricOptions}
			value={view.value}
			onchange={(id) => onvalue(id as ExploreMetric)}
			class="self-start"
		/>
		<TrendChart
			values={alongRows.map((row) => row[view.value])}
			labels={alongRows.map((row) => row.label)}
			periodLabel={(code) => nameOf(view.rows, code)}
			{format}
			reference={isRate ? EVEN : null}
			wide
		/>
	</section>
{:else if lines.length > 0 && periods.length >= FEWEST_POINTS}
	<section class="rounded-lg border border-border bg-card p-3 sm:p-4">
		<TrendLines
			{lines}
			{periods}
			periodLabel={periodName}
			tickLabel={tickName}
			{format}
			reference={isRate ? EVEN : null}
			fromZero={!isRate}
			label={m.explore_over_time({ metric: METRIC_LABELS[view.value]() })}
		/>
	</section>
{/if}
