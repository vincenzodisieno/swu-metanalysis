<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { env } from '$env/dynamic/public';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';
	import { plainRoute, recordablePath, track } from '$lib/usage';

	/**
	 * How many people read this, and which pages. See usage.ts for what is sent and
	 * docs/guida-utente.md for what the readers are told about it.
	 */
	let last = '';

	afterNavigate(() => {
		const path = deLocalizeUrl(page.url).pathname;
		// A filter written in the address is a navigation too, and not another page.
		if (path === last) return;
		last = path;
		if (page.status === 404) {
			track('not_found', { path });
			return;
		}
		const route = plainRoute(page.route.id);
		track('view', { route, path: recordablePath(route, path) });
	});

	/** An unknown address draws the error page without a navigation of its own. */
	onMount(() => {
		if (page.status === 404 && last === '') track('not_found', { path: page.url.pathname });
	});

	/**
	 * Proof to Google that this domain is ours, which is what unlocks the report
	 * of which searches found the site - the one number that says whether opening
	 * it to everybody worked.
	 *
	 * A tag rather than the DNS record, because the record lives in a different
	 * repository and this one can be set the same way everything else here is.
	 * Empty until somebody puts the token in, and then it is one line in a head.
	 */
	const searchConsole = $derived(
		// Google hands the token out as `google-site-verification=…`, which is the
		// form the DNS record wants and not the form the tag wants - the prefix is
		// already the attribute's name. Accepting both is a line of code; getting
		// it wrong fails silently, which is worse.
		env.PUBLIC_SEARCH_CONSOLE_TOKEN?.replace(/^google-site-verification=/, '')
	);
</script>

<svelte:head>
	{#if searchConsole}
		<meta name="google-site-verification" content={searchConsole} />
	{/if}
</svelte:head>
