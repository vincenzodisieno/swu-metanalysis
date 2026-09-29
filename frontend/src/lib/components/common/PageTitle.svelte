<script lang="ts">
	import type { Component } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { page } from '$app/state';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';
	import { canGoBack } from '$lib/history.svelte';
	import { sectionIcon } from '$lib/navigation';
	import { m } from '$lib/paraglide/messages';
	import { cn } from '$lib/utils';

	/**
	 * The page's heading, with the section's own nav icon beside it - and, for a
	 * page that declares nothing better, its document title too.
	 *
	 * A public page states its own title through `meta` on its load, because what
	 * a heading should say and what a search result should say are not the same
	 * sentence: the heading over the standings reads *Meta*, which is right above
	 * a table and useless as the only words in a search result. Where that exists
	 * it wins, and this stays out of the head entirely - two `<title>` elements
	 * in one document is a choice nobody made.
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
		 * An href to the page's parent. Clicked, it goes *back* whenever there is
		 * an entry of ours below this one - which returns the reader to the page
		 * they actually came from, scrolled where they left it - and follows the
		 * href only when there is none, as on a page opened from a shared link.
		 * See history.svelte.ts.
		 *
		 * A callback for the handful of pages with no parent to name at all.
		 */
		back?: string | (() => void);
		/** Names the destination when there is one to name. Default: "Back". */
		backLabel?: string;
		/** For the odd page that centres its heading rather than left-aligning it. */
		class?: string;
		/**
		 * Buttons that belong to the page rather than to its content - the other
		 * readings of the same data, usually.
		 *
		 * Beside the heading rather than in a band of their own: on a phone a row
		 * of buttons under the title is another eighty pixels between the reader
		 * and the thing they opened the page for.
		 */
		actions?: import('svelte').Snippet;
	}

	let { title, icon, subtitle, back, backLabel, class: className, actions }: Props = $props();

	/** True where the page's own load already said what the document is called. */
	const declared = $derived(Boolean((page.data.meta as { title?: string } | undefined)?.title));

	const Icon = $derived(icon ?? sectionIcon(deLocalizeUrl(page.url).pathname));

	// min-h-9 rather than the bare line of text it used to be: at 20px tall it
	// was under half the target a thumb needs, and it is the only way back off
	// the pages that have no nav entry of their own.
	const backClass =
		'inline-flex min-h-9 w-fit items-center gap-1 py-1.5 text-sm text-primary hover:underline';

	/**
	 * Left as a real link with a real href: middle-click, "open in new tab" and
	 * the status bar all keep working, and a modified click is left to the
	 * browser rather than swallowed into a history move in this tab.
	 */
	function goBack(event: MouseEvent) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
			return;
		}
		if (!canGoBack()) return;
		event.preventDefault();
		history.back();
	}
</script>

<svelte:head>
	{#if !declared}
		<title>{title} · {m.app_name()}</title>
	{/if}
</svelte:head>

{#snippet backContent()}
	<ChevronLeft class="size-4 shrink-0" aria-hidden="true" />
	{backLabel ?? m.common_back()}
{/snippet}

<div class="flex flex-col gap-1">
	{#if typeof back === 'string'}
		<!-- The caller resolves the path; the rule only sees the prop. -->
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
		<a href={back} class={backClass} onclick={goBack}>
			{@render backContent()}
		</a>
	{:else if back}
		<button type="button" class={backClass} onclick={back}>
			{@render backContent()}
		</button>
	{/if}
	<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
		<div class={cn('flex items-center gap-2', className)}>
			{#if Icon}
				<Icon class="size-6 shrink-0 text-primary" aria-hidden="true" />
			{/if}
			<h1 class="text-2xl font-bold tracking-tight">{title}</h1>
		</div>
		{#if actions}
			<!-- Scrolls rather than wraps, for the same reason the scope strip does:
				 on a phone three of these are two rows before anything else. -->
			<div
				class="-mx-1 flex max-w-full gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible"
			>
				{@render actions()}
			</div>
		{/if}
	</div>
	{#if subtitle}
		<p class="text-sm text-muted-foreground">{subtitle}</p>
	{/if}
</div>
