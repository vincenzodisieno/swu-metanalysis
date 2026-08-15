<script lang="ts">
	import type { Component } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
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
		/**
		 * Where the page came from, for the ones the nav cannot get back to - a
		 * detail, a form, a report under a section.
		 *
		 * An href when the page has one parent, so it survives being opened from a
		 * shared link; a callback (`() => history.back()`, which has to stay
		 * bound to `history` or it throws) for the pages reached from more than
		 * one place, where the list is not necessarily where the reader was.
		 */
		back?: string | (() => void);
		/** Names the destination when there is one to name. Default: "Back". */
		backLabel?: string;
		/** For the odd page that centres its heading rather than left-aligning it. */
		class?: string;
	}

	let { title, icon, subtitle, back, backLabel, class: className }: Props = $props();

	const Icon = $derived(icon ?? sectionIcon(deLocalizeUrl(page.url).pathname));

	// min-h-9 rather than the bare line of text it used to be: at 20px tall it
	// was under half the target a thumb needs, and it is the only way back off
	// the pages that have no nav entry of their own.
	const backClass =
		'inline-flex min-h-9 w-fit items-center gap-1 py-1.5 text-sm text-primary hover:underline';
</script>

<svelte:head>
	<title>{title} · {m.app_name()}</title>
</svelte:head>

{#snippet backContent()}
	<ChevronLeft class="size-4 shrink-0" aria-hidden="true" />
	{backLabel ?? m.common_back()}
{/snippet}

<div class="flex flex-col gap-1">
	{#if typeof back === 'string'}
		<!-- The caller resolves the path; the rule only sees the prop. -->
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
		<a href={back} class={backClass}>
			{@render backContent()}
		</a>
	{:else if back}
		<button type="button" class={backClass} onclick={back}>
			{@render backContent()}
		</button>
	{/if}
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
