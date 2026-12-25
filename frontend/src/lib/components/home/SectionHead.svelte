<script lang="ts">
	import type { Snippet } from 'svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	/** A block's name and the page that answers the same question at length. */
	interface Props {
		title: string;
		href?: string;
		link?: string;
		aside?: Snippet;
	}

	let { title, href, link, aside }: Props = $props();
</script>

<div class="flex min-h-9 items-center justify-between gap-3">
	<h2 class="font-display text-lg font-semibold">{title}</h2>
	{@render aside?.()}
	{#if href && link}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller resolves the path; the rule only sees the prop -->
		<a
			{href}
			class="inline-flex min-h-9 shrink-0 items-center gap-0.5 text-sm text-primary hover:underline"
		>
			{link}
			<ChevronRight class="size-4" aria-hidden="true" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/if}
</div>
