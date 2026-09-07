<script lang="ts">
	import { resolve } from '$lib/paths';
	import { releaseState } from '$lib/releases.svelte';
	import { m } from '$lib/paraglide/messages';
	import DiscordLink from './DiscordLink.svelte';

	/**
	 * Every public section, spelled out as plain links.
	 *
	 * The header groups four of these behind a menu, which is right for a person
	 * - the row would not otherwise fit - and wrong for anything that does not
	 * click: the menu's contents are not in the document until it is opened, so
	 * to a crawler the players page simply did not exist. Here they are markup on
	 * every page, which is also how somebody at the bottom of a long list finds
	 * the way on without scrolling back up.
	 */
	const sections = $derived([
		{ href: resolve('/meta'), label: m.nav_meta_standings() },
		{ href: resolve('/matchups'), label: m.nav_matchups() },
		{ href: resolve('/weekly'), label: m.nav_weekly() },
		{ href: resolve('/decklists'), label: m.nav_decklists() },
		{ href: resolve('/tournaments'), label: m.nav_tournaments() },
		{ href: resolve('/players'), label: m.nav_players() },
		{ href: resolve('/cards'), label: m.nav_catalog() },
		{ href: resolve('/changes'), label: m.nav_changes() },
		{ href: resolve('/method'), label: m.nav_method() },
		{ href: resolve('/news'), label: m.news_title() },
		{ href: resolve('/releases'), label: m.releases_title() }
	]);
</script>

<footer class="flex flex-col items-center gap-3 pt-10 text-xs text-muted-foreground">
	<nav aria-label={m.nav_menu()}>
		<ul class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
			{#each sections as section (section.href)}
				<li>
					<a class="hover:text-foreground hover:underline" href={section.href}>{section.label}</a>
				</li>
			{/each}
		</ul>
	</nav>

	<!-- The one link off this site, and the reason it is here: the server posts
		 the week's report by itself every Monday, and nothing on the site said so. -->
	<DiscordLink />

	<!-- The version arrives a beat after the page; until it does there is simply
		 no line, which beats showing "v—" on every load. -->
	{#if releaseState.latest}
		<a class="hover:text-foreground" href={resolve('/releases')} title={m.releases_title()}>
			{m.app_name()}
			<span class="tabular-nums">v{releaseState.latest.version}</span>
		</a>
	{/if}
</footer>
