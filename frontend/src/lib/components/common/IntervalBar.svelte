<script lang="ts">
	import { cn } from '$lib/utils';

	/**
	 * A win rate as what it really is: a stretch of values around fifty.
	 *
	 * The dot is the estimate and the line how far the truth may sit from it, so a
	 * deck at 58% on nine matches reads as "nobody knows" without a second glance at
	 * the sample. The scale stops at twenty points either side of even: past that the
	 * interval is only saying that there is no data.
	 */
	interface Props {
		value: number;
		interval: [number, number];
		class?: string;
	}

	let { value, interval, class: className }: Props = $props();

	const REACH = 20;
	const at = (percentage: number) =>
		50 + (Math.max(-REACH, Math.min(REACH, percentage - 50)) / REACH) * 50;

	const tone = $derived(
		interval[0] > 50 ? 'bg-success' : interval[1] < 50 ? 'bg-destructive' : 'bg-muted-foreground'
	);
</script>

<span class={cn('relative block h-3', className)} aria-hidden="true">
	<span class="absolute inset-y-0 left-1/2 w-px bg-border"></span>
	<span
		class="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full opacity-45 {tone}"
		style="left: {at(interval[0])}%; right: {100 - at(interval[1])}%"
	></span>
	<span
		class="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full {tone}"
		style="left: {at(value)}%"
	></span>
</span>
