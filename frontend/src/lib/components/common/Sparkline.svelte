<script lang="ts">
	import { cn } from '$lib/utils';

	/**
	 * A series small enough to sit in a row, for its direction rather than its values:
	 * the figure is always printed next to it.
	 */
	interface Props {
		values: (number | null)[];
		/** What the bottom stands for: nothing for a share, but a win rate never gets near it. */
		floor?: number;
		width?: number;
		class?: string;
	}

	let { values, floor = 0, width = 72, class: className }: Props = $props();

	const HEIGHT = 24;
	const PAD = 3;

	const points = $derived.by(() => {
		const present = values.filter((value): value is number => value !== null);
		const span = Math.max(...present, floor + 0.1) - floor;
		const step = (width - PAD * 2) / Math.max(1, values.length - 1);
		return values.map((value, index) =>
			value === null
				? null
				: {
						x: PAD + index * step,
						y: HEIGHT - PAD - (Math.max(0, value - floor) / span) * (HEIGHT - PAD * 2)
					}
		);
	});

	/** Lifted over a period the deck was not in, so an absence reads as a gap. */
	const path = $derived.by(() => {
		let drawn = '';
		let pen = 'M';
		for (const point of points) {
			if (!point) {
				pen = 'M';
				continue;
			}
			drawn += `${pen}${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
			pen = 'L';
		}
		return drawn;
	});
	const last = $derived(points.findLast((point) => point !== null) ?? null);
</script>

<svg
	viewBox="0 0 {width} {HEIGHT}"
	class={cn('h-6 w-18 shrink-0 overflow-visible', className)}
	aria-hidden="true"
>
	<path
		d={path}
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		opacity="0.7"
	/>
	{#if last}
		<circle cx={last.x} cy={last.y} r="2.25" fill="currentColor" />
	{/if}
</svg>
