<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '$lib/utils';

	interface Props extends HTMLAttributes<HTMLDivElement> {
		header?: Snippet;
		footer?: Snippet;
		children?: Snippet;
		padding?: boolean;
	}

	let { class: className, header, footer, children, padding = true, ...rest }: Props = $props();
</script>

<div
	class={cn('rounded-lg border border-border bg-card text-card-foreground shadow-sm', className)}
	{...rest}
>
	<!-- Padding steps down on small screens: p-6 on both sides of a phone eats a
		 sixth of the viewport, which is what pushed the data-heavy pages into a
		 horizontal scroll. -->
	{#if header}
		<div class={cn('flex flex-col gap-1.5', padding && 'p-4 pb-0 sm:p-6 sm:pb-0')}>
			{@render header()}
		</div>
	{/if}
	{#if children}
		<div class={padding ? 'p-4 sm:p-6' : ''}>
			{@render children()}
		</div>
	{/if}
	{#if footer}
		<div class={cn('flex items-center gap-2', padding && 'p-4 pt-0 sm:p-6 sm:pt-0')}>
			{@render footer()}
		</div>
	{/if}
</div>
