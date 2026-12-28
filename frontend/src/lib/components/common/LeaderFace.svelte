<script lang="ts">
	import CardImage from './CardImage.svelte';
	import { aspectDot, aspectSurface } from '$lib/aspects';
	import { barColours } from '$lib/leader-colours';
	import { cn } from '$lib/utils';

	/**
	 * A deck's picture: its leader, over a bar of the leader's own colour. On the axes
	 * that group by base there is no leader, and the base takes the place of both.
	 */
	interface Props {
		leader: string;
		base: string;
		/** The base's. */
		aspect?: string | null;
		shape?: 'face' | 'scene';
		/** The base's colour in a corner, for where its name is not written beside. */
		baseDot?: boolean;
		preview?: boolean;
		/** The tile's size and corners. */
		class?: string;
	}

	let {
		leader,
		base,
		aspect,
		shape = 'face',
		baseDot = false,
		preview = true,
		class: className
	}: Props = $props();

	const bar = $derived(barColours({ leader, aspect }));
</script>

<span class={cn('relative block shrink-0 overflow-hidden rounded-[5px]', className)}>
	<CardImage
		name={leader || base}
		type={leader ? 'Leader' : 'Base'}
		{shape}
		{preview}
		tint={aspectSurface(aspect)}
		class="size-full rounded-none"
		alt=""
	/>
	{#if bar.length > 0}
		<span class="absolute inset-x-0 bottom-0 flex h-1">
			{#each bar as colour, piece (piece)}
				<span class="flex-1 {aspectDot(colour)}"></span>
			{/each}
		</span>
	{/if}
	{#if baseDot && leader && base}
		<span
			class="absolute top-0.5 right-0.5 size-2 rounded-full ring-[1.5px] ring-card {aspectDot(
				aspect
			)}"
		></span>
	{/if}
</span>
