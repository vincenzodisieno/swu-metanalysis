<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '$lib/utils';

	/**
	 * A block standing in for something that is still loading.
	 *
	 * Shaped like what it replaces - a row of leader art and two lines of text
	 * reserves exactly that - so the page does not jump when the data lands, and
	 * so a slow request reads as "coming" rather than as "empty". A line of grey
	 * text saying "Loading…" did neither.
	 *
	 * aria-hidden with a busy region around it: a screen reader is told the
	 * region is loading once, not read a dozen empty boxes.
	 */
	interface Props extends HTMLAttributes<HTMLDivElement> {
		/** Rounded like the thing it stands for: text lines, not cards. */
		rounded?: 'sm' | 'md' | 'full';
	}

	let { class: className, rounded = 'sm', ...rest }: Props = $props();

	const radius = { sm: 'rounded', md: 'rounded-lg', full: 'rounded-full' };
</script>

<div
	aria-hidden="true"
	class={cn('animate-pulse bg-muted motion-reduce:animate-none', radius[rounded], className)}
	{...rest}
></div>
