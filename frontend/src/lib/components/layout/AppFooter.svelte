<script lang="ts">
	import Flag from '@lucide/svelte/icons/flag';
	import { resolve } from '$lib/paths';
	import { releaseState } from '$lib/releases.svelte';
	import { navGroups } from '$lib/nav-groups.svelte';
	import { m } from '$lib/paraglide/messages';
	import DiscordLink from './DiscordLink.svelte';
	import InstagramLink from './InstagramLink.svelte';

	/**
	 * The public sections again, as plain links in every page's own markup.
	 *
	 * On a phone the menu is not in the document until it is opened, so to a crawler
	 * the players page simply did not exist. It is also how somebody at the bottom of
	 * a long list finds the way on without scrolling back up.
	 */
	const sections = $derived(
		navGroups()
			.filter((group) => group.key !== 'system')
			.flatMap((group) => group.links)
	);

	const PLAIN_LINK = 'inline-flex min-h-8 items-center hover:text-foreground hover:underline';
</script>

<footer class="flex flex-col items-center gap-3 pt-10 text-xs text-muted-foreground">
	<nav aria-label={m.nav_menu()}>
		<ul class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
			{#each sections as section (section.href)}
				<li>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- every href in nav-groups is already a resolve() call; the rule cannot see through the array -->
					<a class="hover:text-foreground hover:underline" href={section.href}>{section.label}</a>
				</li>
			{/each}
		</ul>
	</nav>

	<!-- The Discord server and the Instagram page are the only links off this site: both
		 tell what the tournaments said by themselves, and nothing else here says they exist. -->
	<div class="flex flex-wrap items-center justify-center gap-x-5">
		<a
			class="inline-flex min-h-8 items-center gap-1.5 hover:text-foreground hover:underline"
			href={resolve('/feedback')}
		>
			<Flag class="size-4 shrink-0" aria-hidden="true" />
			{m.feedback_report_page()}
		</a>
		<DiscordLink />
		<InstagramLink />
		<a class={PLAIN_LINK} href={resolve('/about')}>{m.about_title()}</a>
		<a class={PLAIN_LINK} href={resolve('/privacy')}>{m.privacy_title()}</a>
	</div>

	<p class="max-w-prose text-center">{m.footer_unofficial()}</p>

	<!-- The version arrives a beat after the page; until it does there is simply
		 no line, which beats showing "v—" on every load. -->
	{#if releaseState.latest}
		<a class="hover:text-foreground" href={resolve('/releases')} title={m.releases_title()}>
			{m.app_name()}
			<span class="tabular-nums">v{releaseState.latest.version}</span>
		</a>
	{/if}
</footer>
