<script lang="ts" module>
	import type { Component } from 'svelte';

	export interface Segment {
		id: string;
		label: string;
		icon?: Component;
	}
</script>

<script lang="ts">
	import { cn } from '$lib/utils';

	/**
	 * Two to four readings of the same data, one of which is always on.
	 *
	 * `iconOnly` keeps the words for a screen reader and the tooltip: how a table is
	 * drawn is recognised from the picture, and the words would take a row of phone.
	 */
	interface Props {
		label: string;
		segments: Segment[];
		value: string;
		onchange: (id: string) => void;
		iconOnly?: boolean;
		class?: string;
	}

	let { label, segments, value, onchange, iconOnly = false, class: className }: Props = $props();
</script>

<div
	role="group"
	aria-label={label}
	class={cn(
		'inline-flex h-10 max-w-full shrink-0 overflow-x-auto rounded-md border border-border bg-card p-0.5 sm:h-9',
		className
	)}
>
	{#each segments as segment (segment.id)}
		{@const Icon = segment.icon}
		<button
			type="button"
			aria-pressed={value === segment.id}
			aria-label={segment.label}
			title={iconOnly ? segment.label : undefined}
			class="inline-flex min-w-9 items-center justify-center gap-1.5 rounded-[5px] px-2.5 text-sm font-medium whitespace-nowrap transition-colors {value ===
			segment.id
				? 'bg-secondary text-secondary-foreground'
				: 'text-muted-foreground hover:text-foreground'}"
			onclick={() => onchange(segment.id)}
		>
			{#if Icon}
				<!-- On a phone three words fit and three words with their icons do not. -->
				<Icon class="size-4 shrink-0 {iconOnly ? '' : 'max-sm:hidden'}" aria-hidden="true" />
			{/if}
			{#if !iconOnly}{segment.label}{/if}
		</button>
	{/each}
</div>
