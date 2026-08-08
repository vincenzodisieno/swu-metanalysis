<script lang="ts">
	import type { Pathname } from '$app/types';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { locales, localizeHref } from '$lib/paraglide/runtime';
	import '$lib/styles/theme.css';
	import logo from '$lib/assets/logo.svg';
	import AppHeader from '$lib/components/layout/AppHeader.svelte';
	import { Toaster } from '$lib/components/common';
	import { m } from '$lib/paraglide/messages';

	let { children } = $props();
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
		<a href={resolve(localizeHref(page.url.pathname, { locale }) as Pathname)}>{locale}</a>
	{/each}
</div>
