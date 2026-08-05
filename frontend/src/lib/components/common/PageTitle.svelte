<script lang="ts">
	import type { Component } from 'svelte';
	import { page } from '$app/state';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';
	import { sectionIcon } from '$lib/navigation';
	import { m } from '$lib/paraglide/messages';
	import { cn } from '$lib/utils';

	/**
	 * The page's heading and its document title in one place, so the two can
	 * never disagree, with the section's own nav icon beside it.
	 *
	 * The icon is derived from the route rather than passed in: every page in a
	 * section shares one, and a per-page prop would be one more thing to keep in
	 * step with the nav. `icon` is only for a page that has no section of its
	 * own.
	 */
	interface Props {
		title: string;
		icon?: Component;
		/** Sits under the heading, at the width the heading occupies. */
		subtitle?: string;
		/** For the odd page that centres its heading rather than left-aligning it. */
		class?: string;
	}

	let { title, icon, subtitle, class: className }: Props = $props();

	const Icon = $derived(icon ?? sectionIcon(deLocalizeUrl(page.url).pathname));
</script>

<svelte:head>
	<title>{title} · {m.app_name()}</title>
</svelte:head>

<div>
	<div class={cn('flex items-center gap-2', className)}>
		{#if Icon}
			<Icon class="size-6 shrink-0 text-primary" aria-hidden="true" />
		{/if}
		<h1 class="text-2xl font-bold tracking-tight">{title}</h1>
	</div>
	{#if subtitle}
		<p class="text-sm text-muted-foreground">{subtitle}</p>
	{/if}
</div>
