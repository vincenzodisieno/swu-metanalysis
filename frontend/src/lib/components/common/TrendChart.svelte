<script lang="ts">
	import {
		CHART_BOX,
		dayMonth,
		leftPercent,
		localDate,
		niceDomain,
		topPercent,
		type ChartBox
	} from '$lib/chart';
	import LineChart from './LineChart.svelte';

	/**
	 * One series over time, with the axes it needs to be read.
	 *
	 * The bare LineChart is a sparkline: it carries no text, because it is drawn
	 * as one of a grid of small multiples where the surrounding page says what
	 * the numbers are. Shown on its own and full width it stops being readable -
	 * a plot with no dates under it cannot answer "when", which is the only
	 * question a time series is asked.
	 */
	interface Props {
		/** One per period; null is an absence and breaks the line. */
		values: (number | null)[];
		/** ISO date per period, same order as `values`. */
		labels: string[];
		format: (value: number) => string;
		/** Text colour class the line inherits through currentColor. */
		colorClass?: string;
		/** Drawn as a hairline behind the data - 50% on a win-rate plot. */
		reference?: number | null;
		caption?: string;
		/** How a period is written; a day and its month unless the periods are longer. */
		periodLabel?: (iso: string) => string;
		/** The caller has given it a column: fill it, cap and all. */
		wide?: boolean;
	}

	function dayLabel(iso: string): string {
		const date = localDate(iso);
		return date ? dayMonth(date) : iso;
	}

	let {
		values,
		labels,
		format,
		colorClass = 'text-primary',
		reference = null,
		caption,
		periodLabel = dayLabel,
		wide = false
	}: Props = $props();

	let hovered = $state<number | null>(null);

	/**
	 * Drawn in the pixels of its own column once that is known: scaled up from a small
	 * drawing, a chart as wide as a page had lines as thick as a finger and stood as tall
	 * as the screen.
	 */
	let width = $state(0);
	const box: ChartBox = $derived(
		width === 0
			? CHART_BOX
			: { ...CHART_BOX, width, height: Math.round(Math.min(Math.max(width * 0.34, 110), 240)) }
	);

	const present = $derived(values.filter((value): value is number => value !== null));
	const domain = $derived(niceDomain(present, reference === null ? [] : [reference]));
	const ticks = $derived([domain[0], (domain[0] + domain[1]) / 2, domain[1]]);

	/**
	 * A label per period while they fit, thinned out evenly once they do not.
	 *
	 * Every label is placed at its own point's x, never spread evenly across the
	 * row: with four periods, an evenly spread middle label sat under the second
	 * point and read as the midpoint of the range, which is a date the chart
	 * never plotted there.
	 */
	const LABEL_WIDTH = 76;
	const mostLabels = $derived(Math.min(Math.max(Math.floor(box.width / LABEL_WIDTH), 2), 9));

	const axis = $derived.by(() => {
		const count = labels.length;
		if (count === 0) return [];

		/*
		 * Walked backwards from the last period, not forwards from the first.
		 *
		 * The last one is the period the reader is actually looking at, so it has
		 * to be named; striding forwards from zero lands on it only by luck, and
		 * forcing it in afterwards put it a single period from its neighbour -
		 * "Aug 03Aug 10", two dates printed over each other. Counting back from it
		 * instead makes every gap exactly one stride wide by construction.
		 */
		const stride = Math.max(1, Math.ceil(count / mostLabels));
		const marks: { index: number; label: string; left: number }[] = [];
		for (let index = count - 1; index >= 0; index -= stride) {
			marks.unshift({
				index,
				label: periodLabel(labels[index]),
				left: leftPercent(index, count, box)
			});
		}

		return marks;
	});

	const readout = $derived.by(() => {
		const index = hovered ?? values.findLastIndex((value) => value !== null);
		const value = index >= 0 ? values[index] : null;
		return value === null || index < 0
			? null
			: { date: periodLabel(labels[index] ?? ''), value: format(value) };
	});
</script>

<!-- Capped where it stands alone, since a line a page wide says nothing more than one half
	 as long; the cap comes off where the caller has given the chart a column of its own. -->
<div class="flex min-w-0 flex-col gap-2 {wide ? 'w-full' : 'w-full max-w-xl'}">
	<div class="flex items-baseline justify-between gap-3">
		{#if caption}
			<span class="text-xs text-muted-foreground">{caption}</span>
		{/if}
		{#if readout}
			<span class="text-sm tabular-nums">
				<span class="font-semibold">{readout.value}</span>
				<span class="text-xs text-muted-foreground">{readout.date}</span>
			</span>
		{/if}
	</div>

	<!-- The axes are HTML around the SVG, not text inside it: the chart scales to
		 its column, and text in a scaled viewBox renders at a different size in
		 every breakpoint. -->
	<div class="pl-10">
		<!-- The value ticks are placed against *this* box, which is the chart and
			 nothing else. Positioned against the whole block instead - dates row
			 included - the percentages were read off a container taller than the
			 plot, so the bottom tick landed below the chart and, on a phone, in the
			 same few pixels as the first date. Pulled back out into the gutter the
			 padding above reserves for them. -->
		<div class="relative" bind:clientWidth={width}>
			{#each ticks as tick (tick)}
				<span
					class="absolute -left-10 w-9 -translate-y-1/2 text-right text-xs text-muted-foreground tabular-nums"
					style="top: {topPercent(tick, domain, box)}%"
				>
					{format(tick)}
				</span>
			{/each}
			<LineChart
				{values}
				{domain}
				{box}
				{format}
				{colorClass}
				{reference}
				labels={labels.map(periodLabel)}
				activeIndex={hovered}
				onhover={(index) => (hovered = index)}
			/>
		</div>
		<!-- Absolutely placed, each under its own point; see `axis`. The row keeps
			 a height of its own so the block below does not ride up into it.

			 The ends are anchored by their own edge rather than centred: a centred
			 first label hangs half its width to the left of the plot, which on a
			 narrow chart is right where the value ticks are. -->
		<div class="relative mt-1 h-4 text-xs text-muted-foreground tabular-nums">
			{#each axis as mark, index (mark.index)}
				<span
					class="absolute whitespace-nowrap {index === 0
						? ''
						: index === axis.length - 1
							? '-translate-x-full'
							: '-translate-x-1/2'}"
					style="left: {mark.left}%"
				>
					{mark.label}
				</span>
			{/each}
		</div>
	</div>
</div>
