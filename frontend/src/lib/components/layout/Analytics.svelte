<script lang="ts">
	import { env } from '$env/dynamic/public';

	/**
	 * How many people read this, and how they found it.
	 *
	 * Nothing here identifies anybody: no cookie, no local storage, no
	 * fingerprint, no third party. What it counts is the page and the referrer,
	 * which is what "did opening the site work" is a question about - and it is
	 * why there is no consent banner, because there is nothing to consent to.
	 *
	 * Off unless configured. The two variables are set for the deployed stack and
	 * unset everywhere else, so a dev machine and the test suite count nothing and
	 * nobody has to remember to turn it off.
	 *
	 * The script is served from our own domain rather than a vendor's: a
	 * third-party counter is a third party watching our readers, which is the
	 * thing being avoided.
	 */
	const src = $derived(env.PUBLIC_ANALYTICS_URL);
	const site = $derived(env.PUBLIC_ANALYTICS_SITE_ID);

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
	{#if src && site}
		<script defer data-website-id={site} {src}></script>
	{/if}
	{#if searchConsole}
		<meta name="google-site-verification" content={searchConsole} />
	{/if}
</svelte:head>
