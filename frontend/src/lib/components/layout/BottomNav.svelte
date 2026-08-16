<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';
	import { activeHref, SECTION_ICONS } from '$lib/navigation';
	import { m } from '$lib/paraglide/messages';
	import { createCompact } from '$lib/viewport.svelte';

	/**
	 * The four pages the app is opened for, within a thumb's reach.
	 *
	 * On a phone every destination sits behind the burger in the top right
	 * corner - the furthest point on the screen from where a hand holding a
	 * 844px-tall device actually is, and the app is used standing up between
	 * rounds. The burger stays for everything else; these four are the ones
	 * worth a permanent row.
	 *
	 * Not the admin pages, and not the catalog: whoever is auditing card imports
	 * is not doing it one-handed at an event.
	 *
	 * The paths themselves live in BOTTOM_NAV_PATHS, because the burger menu
	 * drops whatever is already down here rather than listing it twice.
	 */
	const tabs = $derived([
		{
			href: resolve('/dashboard'),
			label: m.dashboard_title(),
			icon: SECTION_ICONS['/dashboard']
		},
		{ href: resolve('/meta'), label: m.nav_meta_standings(), icon: SECTION_ICONS['/meta'] },
		{ href: resolve('/matchups'), label: m.nav_matchups(), icon: SECTION_ICONS['/matchups'] },
		{ href: resolve('/decklists'), label: m.nav_decklists(), icon: SECTION_ICONS['/decklists'] },
		{
			href: resolve('/tournaments'),
			label: m.nav_tournaments(),
			icon: SECTION_ICONS['/tournaments']
		}
	]);

	/** min-h-16 on the tabs below; the two have to say the same thing. */
	const BAR_HEIGHT_PX = 64;

	const currentPath = $derived(deLocalizeUrl(page.url).pathname);

	/*
	 * The same longest-match-wins rule the header uses, over the tabs alone - so
	 * `/meta/trend`, which has no tab of its own, marks the section it sits
	 * under instead of marking nothing, and never marks two at once.
	 */
	const current = $derived(
		activeHref(
			currentPath,
			tabs.map((tab) => tab.href)
		)
	);

	const isActive = (href: string) => href === current;

	/**
	 * How much of the screen the bar is covering, for the boxes that size
	 * themselves against what is left of it. Published as a custom property
	 * rather than imported, so nothing has to know whether the bar exists.
	 *
	 * In pixels, not rem: whoever reads it back is doing arithmetic against
	 * `innerHeight`, and a unit it would have to resolve first is a unit it
	 * would resolve wrongly.
	 */
	// Gated on the breakpoint, not just written once: the bar is `sm:hidden`, and
	// a desktop reader whose tables all lost 64px to a bar that is not on screen
	// would be paying for a phone's chrome.
	const compact = createCompact();

	$effect(() => {
		if (!compact.current) return;
		const root = document.documentElement;
		root.style.setProperty('--app-bottom-inset', `${BAR_HEIGHT_PX}px`);
		return () => root.style.removeProperty('--app-bottom-inset');
	});
</script>

<!-- pb-safe via env(): on a phone with a home indicator the bottom 34px of the
	 viewport is not tappable, so a bar flush with it puts its labels under the
	 gesture area. -->
<nav
	class="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur sm:hidden"
	style="padding-bottom: env(safe-area-inset-bottom)"
	aria-label={m.nav_menu()}
>
	<div class="mx-auto flex max-w-7xl">
		{#each tabs as tab (tab.href)}
			{@const active = isActive(tab.href)}
			<a
				href={tab.href}
				aria-current={active ? 'page' : undefined}
				class="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-[0.7rem] {active
					? 'text-primary'
					: 'text-muted-foreground'}"
			>
				<tab.icon class="size-5 shrink-0" aria-hidden="true" />
				<span class="w-full truncate text-center">{tab.label}</span>
			</a>
		{/each}
	</div>
</nav>
