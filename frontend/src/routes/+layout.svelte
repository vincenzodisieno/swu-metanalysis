<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import {
		baseLocale,
		deLocalizeUrl,
		getLocale,
		locales,
		localizeHref
	} from '$lib/paraglide/runtime';
	import '$lib/styles/theme.css';
	import logo from '$lib/assets/logo.svg';
	import bodyFont from '@fontsource/barlow/files/barlow-latin-400-normal.woff2?url';
	import boldFont from '@fontsource/barlow/files/barlow-latin-600-normal.woff2?url';
	import displayFont from '@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-600-normal.woff2?url';
	import AppHeader from '$lib/components/layout/AppHeader.svelte';
	import AppSidebar from '$lib/components/layout/AppSidebar.svelte';
	import BottomNav from '$lib/components/layout/BottomNav.svelte';
	import Analytics from '$lib/components/layout/Analytics.svelte';
	import { Toaster } from '$lib/components/common';
	import { m } from '$lib/paraglide/messages';
	import { createPageScrollMemory } from '$lib/scroll-memory.svelte';
	import { createHistoryDepth } from '$lib/history.svelte';
	import { priceState } from '$lib/prices.svelte';

	let { children } = $props();

	/**
	 * What this page is, as the pages themselves declare it.
	 *
	 * `meta` comes off the page's own load, so it is settled before the document
	 * leaves the server - which is the only moment that matters to whoever is
	 * reading these tags. A page that declares nothing gets the site's name and
	 * description, which is right for the ones nobody should be landing on from
	 * a search in the first place.
	 */
	const meta = $derived(
		page.data.meta as { title?: string; description?: string; image?: string } | undefined
	);

	/**
	 * The picture a chat window draws under the link, where the page has one.
	 *
	 * Absolute, because every platform that fetches it does so from somewhere
	 * else, and a path means nothing to them. Only the pages that describe one
	 * thing carry one, the home counting as the site itself: a filtered table has
	 * no single subject to draw.
	 */
	const image = $derived(meta?.image ? `${page.url.origin}${meta.image}` : null);

	const title = $derived(meta?.title ? `${meta.title} · ${m.app_name()}` : m.app_name());
	const description = $derived(meta?.description ?? m.seo_default_description());
	const trimSlash = (path: string) => (path.length > 1 ? path.replace(/\/$/, '') : path);

	const canonical = $derived(`${page.url.origin}${page.url.pathname}`);

	/**
	 * The same page in every language it exists in.
	 *
	 * The locale lives in the address now - `/meta` is English, `/it/meta`
	 * Italian - so these are two pages as far as a search engine is concerned,
	 * and `hreflang` is what tells it they are the same one. Without it the two
	 * compete with each other and the weaker is dropped, which for us would mean
	 * dropping the Italian.
	 *
	 * `x-default` points at the base locale: it is what a reader whose language
	 * we do not publish should be sent to.
	 */
	const alternates = $derived.by(() => {
		const route = deLocalizeUrl(page.url).pathname;
		return locales.map((locale) => ({
			locale,
			// The trailing slash is trimmed for the same reason the sitemap trims it:
			// localizing `/` gives `/it/`, which redirects to `/it`. A page whose
			// canonical says one address while its own alternate says another that
			// forwards is a page contradicting itself.
			href: `${page.url.origin}${trimSlash(localizeHref(route, { locale }))}`
		}));
	});

	const defaultAlternate = $derived(
		alternates.find((entry) => entry.locale === baseLocale) ?? alternates[0]
	);

	/**
	 * The structured data a page declares, plus the two statements that are true
	 * of every page: who publishes this and what the site is.
	 *
	 * `<` is escaped inside the JSON rather than trusted: the strings in here
	 * come from tournament names and player names, which come from melee, and a
	 * closing script tag inside one would end the block early. Everything else
	 * JSON already escapes.
	 */
	const jsonLd = $derived([
		...((page.data.siteJsonLd as object[] | undefined) ?? []),
		...((page.data.jsonLd as object[] | undefined) ?? [])
	]);

	const serialize = (value: object) => JSON.stringify(value).replace(/</g, '\\u003c');

	// Once, here, rather than per page: every page in the app fetches its
	// content after it mounts, so every page loses the restored scroll.
	createPageScrollMemory();
	// Also once: every page's back link asks how deep it is standing.
	createHistoryDepth();
	onMount(() => priceState.settle());
</script>

<!--
	Every tag that describes the page lives here, once.

	Not in the pages: two `<svelte:head>` blocks each setting a title render two
	`<title>` elements into the same document, and whichever a crawler picks is
	not a decision anybody made. So the pages declare what they are through
	`meta` on their load's data, and this reads it - which also means a page
	without one falls back to the site's own description rather than to nothing.

	The canonical address drops the query string on purpose: the filters are a
	reader's view of a page, not a page of their own, and every combination of
	them indexed separately is the same content under a thousand addresses.
-->
<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="icon" href={logo} />
	<!-- The three files every page opens with: found only through the stylesheet, they
		 arrived after the first paint and the tables shifted under the reader. -->
	{#each [bodyFont, boldFont, displayFont] as font (font)}
		<link rel="preload" as="font" type="font/woff2" href={font} crossorigin="anonymous" />
	{/each}
	<link rel="canonical" href={canonical} />
	{#each alternates as alternate (alternate.locale)}
		<link rel="alternate" hreflang={alternate.locale} href={alternate.href} />
	{/each}
	{#if defaultAlternate}
		<link rel="alternate" hreflang="x-default" href={defaultAlternate.href} />
	{/if}

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={m.app_name()} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonical} />
	<meta property="og:locale" content={getLocale()} />
	{#if image}
		<meta property="og:image" content={image} />
		<meta property="og:image:width" content="1200" />
		<meta property="og:image:height" content="630" />
		<meta name="twitter:image" content={image} />
	{/if}

	<!-- The large card is a promise of a picture, so it is only made where there
		 is one: a card that reserves the space and has nothing to put in it looks
		 broken. -->
	<meta name="twitter:card" content={image ? 'summary_large_image' : 'summary'} />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />

	{#each jsonLd as block, index (index)}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- a JSON-LD block is not markup and cannot be written as text: it is serialised on the server and its one dangerous character is escaped above -->
		{@html `<script type="application/ld+json">${serialize(block)}</` + `script>`}
	{/each}
</svelte:head>

<!-- Counts pages, not people; off unless the deployed stack configures it. -->
<Analytics />

<!-- Two shapes of chrome, one at a time: a column beside the page where there is
	 room for one, a bar over it and a row of tabs under it where there is not. The
	 room each takes is a custom property set in theme.css, so the document the server
	 sends is already laid out. -->
<AppSidebar />

<div class="flex min-h-dvh flex-col pl-[var(--app-sidebar)] transition-[padding] duration-150">
	<AppHeader />

	<!-- The bottom bar floats over the page, so its height is not somewhere content
		 may end. Adding it here is what lets fitViewport subtract one number on both
		 sizes of screen. -->
	<main
		class="mx-auto w-full max-w-[100rem] flex-1 px-4 pt-4 pb-[calc(2rem+var(--app-bottom-inset))] sm:px-6 lg:pt-5"
	>
		{@render children()}
	</main>
</div>

<BottomNav />

<Toaster />
