<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes } from 'svelte/elements';
	import { cn } from '$lib/utils';

	interface Props {
		href?: HTMLAnchorAttributes['href'];
		onclick?: () => void;
		destructive?: boolean;
		disabled?: boolean;
		children: Snippet;
	}

	let { href, onclick, destructive = false, disabled = false, children }: Props = $props();

	const classes = $derived(
		cn(
			'flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-sm transition-colors',
			'hover:bg-accent hover:text-accent-foreground',
			'disabled:pointer-events-none disabled:opacity-50',
			destructive && 'text-destructive hover:bg-destructive/10'
		)
	);
</script>

{#if href}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href is caller-supplied and already resolved, same convention as Button.svelte -->
	<a {href} class={classes} {onclick}>{@render children()}</a>
{:else}
	<button type="button" {disabled} {onclick} class={classes}>{@render children()}</button>
{/if}
