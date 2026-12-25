<script lang="ts">
	import { cn } from '$lib/utils';

	/**
	 * A share as a length, for a column where forty of them are compared by eye.
	 *
	 * `peak` is the value that fills the track: the biggest on screen, because a
	 * field where nothing passes eight per cent would otherwise draw every bar in the
	 * same tenth of it.
	 */
	interface Props {
		value: number;
		peak: number;
		class?: string;
		barClass?: string;
	}

	let { value, peak, class: className, barClass = 'bg-primary' }: Props = $props();

	const width = $derived(peak > 0 ? Math.min(100, Math.max((value / peak) * 100, 1.5)) : 0);
</script>

<span class={cn('block h-1.5 overflow-hidden rounded-full bg-muted', className)} aria-hidden="true">
	<span class="block h-full rounded-full {barClass}" style="width: {width}%"></span>
</span>
