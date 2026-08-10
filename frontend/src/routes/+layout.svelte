<script lang="ts">
	import { page } from '$app/state';
	import { locales, localizeHref } from '$lib/paraglide/runtime';
	import '$lib/styles/theme.css';
	import logo from '$lib/assets/logo.svg';
	import AppHeader from '$lib/components/layout/AppHeader.svelte';
	import { Toaster } from '$lib/components/common';
	import { m } from '$lib/paraglide/messages';
	import { createPageScrollMemory } from '$lib/scroll-memory.svelte';

	let { children } = $props();

	// Once, here, rather than per page: every page in the app fetches its
	// content after it mounts, so every page loses the restored scroll.
	createPageScrollMemory();
</script>

<svelte:head>
	<title>{m.app_name()}</title>
	<link rel="icon" href={logo} />
</svelte:head>

<div class="flex min-h-dvh flex-col">
	<AppHeader />

	<main class="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">{@render children()}</main>
</div>

<Toaster />

<div style="display:none">
	{#each locales as locale (locale)}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- localizeHref returns the page's own path with the locale prefix swapped, so there is no route to resolve; passing it through resolve() only forced a cast, and stopped typechecking once the route union grew past TypeScript's overload limit -->
		<a href={localizeHref(page.url.pathname, { locale })}>{locale}</a>
	{/each}
</div>
