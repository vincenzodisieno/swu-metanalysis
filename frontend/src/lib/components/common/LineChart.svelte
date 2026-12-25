<script lang="ts">
	import { CHART_BOX, createScale, linePath, presentPoints, type ChartBox } from '$lib/chart';
	import { cn } from '$lib/utils';

	/**
	 * One series over time, as one small multiple.
	 *
	 * Deliberately single-series. Archetype identity is carried by the SWU aspect
	 * hues, and those fail a colour-vision separation check against each other -
	 * aggression and command sit at deltaE 5.7 for a deuteranope, well under the
	 * threshold at which hue may carry identity even with support. So identity is
	 * never in the colour here: each chart is titled with its own archetype and
	 * plots one line, and the hue only reinforces what the title already said.
	 * A multi-series version of this chart would be unreadable for roughly one man
	 * in twelve, whatever the legend said.
	 *
	 * No text lives inside the SVG. The element scales to its column, and a
	 * scaled `font-size` would render at a different size in every breakpoint;
	 * the axis labels are HTML around it instead.
	 */
	interface Props {
		/** One entry per period; null is an absence and breaks the line. */
		values: (number | null)[];
		domain: [number, number];
		/** Text colour class the line and dots inherit through currentColor. */
		colorClass: string;
		/** Drawn as a hairline behind the data - 50% on a win-rate plot. */
		reference?: number | null;
		labels: string[];
		format: (value: number) => string;
		activeIndex?: number | null;
		onhover?: (index: number | null) => void;
		/** The drawing's own units; a caller that measured its column passes pixels. */
		box?: ChartBox;
		class?: string;
	}

	let {
		values,
		domain,
		colorClass,
		reference = null,
		labels,
		format,
		activeIndex = null,
		onhover,
		box = CHART_BOX,
		class: className
	}: Props = $props();

	const scale = $derived(createScale(box, values.length, domain[0], domain[1]));
	const path = $derived(linePath(values, scale));
	const dots = $derived(presentPoints(values, scale));
	const last = $derived(dots.at(-1) ?? null);
	const referenceY = $derived(reference === null ? null : scale.y(reference));

	/** Four intervals, matching what niceDomain rounded the domain out to. */
	const gridlines = $derived(
		Array.from({ length: 5 }, (_, step) => domain[0] + ((domain[1] - domain[0]) / 4) * step)
	);

	/**
	 * Nearest period to the pointer, from the element's rendered box rather than
	 * from viewBox units - the SVG is scaled, so the two do not agree.
	 */
	function nearest(event: PointerEvent) {
		const bounds = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
		if (bounds.width === 0 || values.length === 0) return;
		if (values.length === 1) return onhover?.(0);

		const fraction = (event.clientX - bounds.left) / bounds.width;
		const inner = (box.width - box.padX * 2) / box.width;
		const offset = box.padX / box.width;
		const position = ((fraction - offset) / inner) * (values.length - 1);
		onhover?.(Math.min(values.length - 1, Math.max(0, Math.round(position))));
	}

	const activeDot = $derived(
		activeIndex === null ? null : (dots.find((dot) => dot.index === activeIndex) ?? null)
	);

	/**
	 * A touch clears the reading only when it is a mouse leaving the element.
	 * On a touchscreen `pointerleave` fires immediately after `pointerup`, so
	 * clearing there made a tap show a value and drop it in the same frame -
	 * which is why the chart could only be read by holding a finger down.
	 */
	function release(event: PointerEvent) {
		if (event.pointerType === 'mouse') onhover?.(null);
	}
</script>

<!--
	`touch-pan-y` rather than `touch-none`: the charts are most of the page on a
	phone, and taking every gesture meant a swipe that started on one could not
	scroll the page at all. Vertical panning stays with the browser, horizontal
	dragging scrubs the series.

	Selection is off because a press-and-drag over an SVG otherwise starts a text
	selection, and iOS raises its callout menu on the long press.
-->
<svg
	class={cn(
		'block w-full touch-pan-y select-none [-webkit-touch-callout:none]',
		colorClass,
		className
	)}
	viewBox="0 0 {box.width} {box.height}"
	role="img"
	aria-label={labels
		.map((label, index) => `${label}: ${values[index] === null ? '—' : format(values[index]!)}`)
		.join(', ')}
	onpointerdown={nearest}
	onpointermove={nearest}
	onpointerleave={release}
	onpointercancel={() => onhover?.(null)}
>
	<!-- Hairline and solid: a dashed grid reads as a threshold the data has to
		 clear, which is not what a gridline says. -->
	{#each gridlines as value (value)}
		<line
			x1={box.padX}
			x2={box.width - box.padX}
			y1={scale.y(value)}
			y2={scale.y(value)}
			class="stroke-border"
			stroke-width="1"
		/>
	{/each}

	{#if referenceY !== null}
		<line
			x1={box.padX}
			x2={box.width - box.padX}
			y1={referenceY}
			y2={referenceY}
			class="stroke-muted-foreground"
			stroke-width="1"
		/>
	{/if}

	{#if activeDot}
		<line
			x1={activeDot.x}
			x2={activeDot.x}
			y1={box.padY}
			y2={box.height - box.padY}
			class="stroke-muted-foreground"
			stroke-width="1"
		/>
	{/if}

	<path
		d={path}
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
	/>

	<!-- Only the endpoint and the hovered period get a dot. A marker on every
		 period turns a twenty-week line into a dotted rule. -->
	{#if last}
		<circle
			cx={last.x}
			cy={last.y}
			r="4"
			fill="currentColor"
			class="stroke-card"
			stroke-width="2"
		/>
	{/if}
	{#if activeDot && activeDot !== last}
		<circle
			cx={activeDot.x}
			cy={activeDot.y}
			r="4"
			fill="currentColor"
			class="stroke-card"
			stroke-width="2"
		/>
	{/if}
</svg>
