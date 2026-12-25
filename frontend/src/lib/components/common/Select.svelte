<script lang="ts">
	import type { Component } from 'svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import OptionList from './OptionList.svelte';
	import Popover from './Popover.svelte';
	import type { FilterOption } from '$lib/list-query.svelte';
	import { cn } from '$lib/utils';

	/**
	 * One choice among a few, written out with what it decides: "Group by: Leader".
	 *
	 * A strip of six tabs says the same thing in a whole row of its own, and on a
	 * phone in a row that scrolls sideways.
	 */
	interface Props {
		label: string;
		options: FilterOption[];
		value: string;
		onchange: (value: string) => void;
		icon?: Component;
		/** Off where the options speak for themselves, or the row has no room. */
		showLabel?: boolean;
		class?: string;
	}

	let {
		label,
		options,
		value,
		onchange,
		icon: Icon,
		showLabel = true,
		class: className
	}: Props = $props();

	const current = $derived(options.find((option) => option.value === value)?.label ?? value);
</script>

<Popover title={label} class="w-60">
	{#snippet trigger({ open, toggle })}
		<button
			type="button"
			class={cn(
				'inline-flex h-10 max-w-[17rem] shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-sm whitespace-nowrap transition-colors hover:border-muted-foreground/50 sm:h-9',
				className
			)}
			aria-expanded={open}
			aria-label="{label}: {current}"
			onclick={toggle}
		>
			{#if Icon}
				<Icon class="size-4 shrink-0 opacity-60" aria-hidden="true" />
			{/if}
			{#if showLabel}
				<span class="text-muted-foreground">{label}</span>
			{/if}
			<span class="truncate font-medium">{current}</span>
			<ChevronDown class="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
		</button>
	{/snippet}
	{#snippet children({ close })}
		<OptionList
			{options}
			selected={[value]}
			onpick={([next]) => {
				close();
				if (next !== undefined) onchange(next);
			}}
		/>
	{/snippet}
</Popover>
