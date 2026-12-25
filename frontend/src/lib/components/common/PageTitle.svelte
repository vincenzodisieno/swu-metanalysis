<script lang="ts" module>
	import type { MethodTopic } from '$lib/method';

	export type HelpEntry = { label: string; note: string; topic?: MethodTopic };
</script>

<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import { page } from '$app/state';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import Popover from './Popover.svelte';
	import { methodHref } from '$lib/method';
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
		/** A picture of the page's subject, in place of the icon: a player, a deck. */
		leading?: Snippet;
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
		actions?: Snippet;
		/**
		 * What the figures on the page mean, behind one button beside the heading.
		 *
		 * It used to be printed: a paragraph and a row of links between the title and
		 * the table on every page, read once by each reader and scrolled past forever.
		 */
		help?: HelpEntry[];
	}

	let {
		title,
		icon,
		leading,
		subtitle,
		back,
		backLabel,
		class: className,
		actions,
		help
	}: Props = $props();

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
		<div class={cn('flex min-w-0 items-center gap-2', className)}>
			{#if leading}
				{@render leading()}
			{:else if Icon}
				<Icon class="size-6 shrink-0 text-primary" aria-hidden="true" />
			{/if}
			<h1 class="font-display text-2xl leading-8 font-semibold text-balance sm:text-[1.75rem]">
				{title}
			</h1>
			{#if help}
				<Popover title={m.page_help_title()} class="w-96 p-4">
					{#snippet trigger({ open, toggle })}
						<button
							type="button"
							class="flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground sm:size-8"
							aria-expanded={open}
							aria-label={m.page_help_title()}
							title={m.page_help_title()}
							onclick={toggle}
						>
							<CircleHelp class="size-4.5" aria-hidden="true" />
						</button>
					{/snippet}
					<dl class="flex flex-col gap-3 text-sm">
						{#each help as entry (entry.label)}
							<div>
								<dt class="font-semibold">{entry.label}</dt>
								<dd class="mt-0.5 leading-relaxed text-muted-foreground">
									{entry.note}
									{#if entry.topic}
										<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- methodHref() resolves the method route and appends an anchor; the rule cannot see through the call -->
										<a class="text-primary hover:underline" href={methodHref(entry.topic)}>
											{m.method_explain_short()}
										</a>
									{/if}
								</dd>
							</div>
						{/each}
					</dl>
				</Popover>
			{/if}
		</div>
		{#if actions}
			<!-- Scrolls rather than wraps: on a phone three of these are two rows
				 before anything else. -->
			<div
				class="-mx-4 flex max-w-[100vw] [scrollbar-width:none] gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
			>
				{@render actions()}
			</div>
		{/if}
	</div>
	{#if subtitle}
		<p class="max-w-[75ch] text-sm text-muted-foreground">{subtitle}</p>
	{/if}
</div>
