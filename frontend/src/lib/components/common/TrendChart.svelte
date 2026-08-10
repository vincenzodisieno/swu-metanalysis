<script lang="ts">
	import { niceDomain, topPercent } from '$lib/chart';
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
	}

	let {
		values,
		labels,
		format,
		colorClass = 'text-primary',
		reference = null,
		caption
	}: Props = $props();

	let hovered = $state<number | null>(null);

	const present = $derived(values.filter((value): value is number => value !== null));
	const domain = $derived(niceDomain(present, reference === null ? [] : [reference]));
	const ticks = $derived([domain[0], (domain[0] + domain[1]) / 2, domain[1]]);

	function dayLabel(iso: string): string {
		const date = new Date(iso);
		if (Number.isNaN(date.getTime())) return iso;
		return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short' });
	}

	/**
	 * First, middle and last, not one per period.
	 *
	 * A label under every point overlaps itself by the third month of data, and
	 * the reader's question is the range - the exact date of a single point is
	 * what hovering is for.
	 */
	const axis = $derived(
		labels.length === 0
			? []
			: [
					{ index: 0, label: dayLabel(labels[0]), align: 'text-left' },
					...(labels.length > 2
						? [
								{
									index: Math.floor((labels.length - 1) / 2),
									label: dayLabel(labels[Math.floor((labels.length - 1) / 2)]),
									align: 'text-center'
								}
							]
						: []),
					...(labels.length > 1
						? [{ index: labels.length - 1, label: dayLabel(labels.at(-1)!), align: 'text-right' }]
						: [])
				]
	);

	const readout = $derived.by(() => {
		const index = hovered ?? values.findLastIndex((value) => value !== null);
		const value = index >= 0 ? values[index] : null;
		return value === null || index < 0
			? null
			: { date: dayLabel(labels[index] ?? ''), value: format(value) };
	});
</script>

<!-- Capped rather than full-bleed: the plot keeps a 3:1 box, so on a desktop
	 the full width of the page makes it as tall as a phone screen. -->
<div class="flex w-full max-w-xl flex-col gap-2">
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
	<div class="relative pl-10">
		{#each ticks as tick (tick)}
			<span
				class="absolute left-0 -translate-y-1/2 text-[10px] text-muted-foreground tabular-nums"
				style="top: {topPercent(tick, domain)}%"
			>
				{format(tick)}
			</span>
		{/each}
		<LineChart
			{values}
			{domain}
			{format}
			{colorClass}
			{reference}
			labels={labels.map(dayLabel)}
			activeIndex={hovered}
			onhover={(index) => (hovered = index)}
		/>
		<div class="mt-1 flex justify-between text-[10px] text-muted-foreground tabular-nums">
			{#each axis as mark (mark.index)}
				<span class={mark.align}>{mark.label}</span>
			{/each}
		</div>
	</div>
</div>
