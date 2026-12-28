<script lang="ts">
	import LogIn from '@lucide/svelte/icons/log-in';
	import LogOut from '@lucide/svelte/icons/log-out';
	import MenuIcon from '@lucide/svelte/icons/menu';
	import X from '@lucide/svelte/icons/x';
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$lib/paths';
	import { page } from '$app/state';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';
	import { activeHref, SECTION_ICONS } from '$lib/navigation';
	import { navGroups } from '$lib/nav-groups.svelte';
	import { authState } from '$lib/auth.svelte';
	import LocaleToggle from '$lib/components/common/LocaleToggle.svelte';
	import PriceSettings from '$lib/components/common/PriceSettings.svelte';
	import ThemeToggle from '$lib/components/common/ThemeToggle.svelte';
	import { m } from '$lib/paraglide/messages';

	/**
	 * The four questions the app is opened for, within a thumb's reach, and everything
	 * else one tap behind them.
	 *
	 * Below 1024px this is the whole navigation: the app is used standing up between
	 * rounds, and the far corner of the screen is the worst place for a menu.
	 */
	const tabs = $derived([
		{ href: resolve('/'), label: m.nav_overview(), icon: SECTION_ICONS['/'] },
		{ href: resolve('/meta'), label: m.nav_meta_standings(), icon: SECTION_ICONS['/meta'] },
		{ href: resolve('/matchups'), label: m.nav_matchups(), icon: SECTION_ICONS['/matchups'] },
		{
			href: resolve('/meta/prepare'),
			label: m.nav_group_prepare(),
			icon: SECTION_ICONS['/meta/prepare']
		}
	]);

	const groups = $derived(navGroups());
	const currentPath = $derived(deLocalizeUrl(page.url).pathname);

	/** Over every destination, so a page with no tab of its own lights the menu instead. */
	const current = $derived(
		activeHref(
			currentPath,
			groups.flatMap((group) => group.links.map((link) => link.href))
		)
	);
	const onTab = $derived(tabs.some((tab) => tab.href === current));

	let open = $state(false);
	afterNavigate(() => (open = false));

	const TAB =
		'flex h-[60px] flex-1 flex-col items-center justify-center gap-1 px-1 text-[0.72rem] font-medium';
	const tint = (active: boolean) => (active ? 'text-primary' : 'text-muted-foreground');
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && (open = false)} />

{#if open}
	<div
		class="fixed inset-0 z-40 flex flex-col overflow-y-auto overscroll-contain bg-background px-4 pt-3 lg:hidden"
		style="padding-bottom: calc(76px + env(safe-area-inset-bottom))"
		role="dialog"
		aria-label={m.nav_menu()}
	>
		<div class="flex items-center justify-between">
			<div class="-ml-2 flex items-center gap-1">
				<LocaleToggle />
				<PriceSettings />
				<ThemeToggle />
			</div>
			<button
				type="button"
				class="-mr-2 flex size-11 items-center justify-center rounded-md text-muted-foreground"
				aria-label={m.common_close()}
				onclick={() => (open = false)}
			>
				<X class="size-6" aria-hidden="true" />
			</button>
		</div>

		{#each groups as group (group.key)}
			<p class="pt-4 pb-1 text-sm text-muted-foreground">{group.label}</p>
			<div class="grid grid-cols-2 gap-x-2 sm:grid-cols-3">
				{#each group.links as link (link.href)}
					<!-- eslint-disable svelte/no-navigation-without-resolve -- every href in nav-groups is already a resolve() call; the rule cannot see through the array -->
					<a
						href={link.href}
						class="flex min-h-11 items-center gap-2.5 text-[0.95rem] {link.href === current
							? 'font-semibold text-primary'
							: ''}"
						aria-current={link.href === current ? 'page' : undefined}
					>
						<link.icon class="size-4.5 shrink-0 opacity-70" aria-hidden="true" />
						<span class="truncate">{link.label}</span>
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{/each}
			</div>
		{/each}

		<div class="mt-4 border-t border-border pt-2">
			{#if authState.isAuthenticated}
				<button
					type="button"
					class="flex min-h-11 items-center gap-2.5 text-[0.95rem]"
					onclick={() => {
						open = false;
						authState.logout();
					}}
				>
					<LogOut class="size-4.5 opacity-70" aria-hidden="true" />
					{m.nav_log_out()}
				</button>
			{:else}
				<a href={resolve('/login')} class="flex min-h-11 items-center gap-2.5 text-[0.95rem]">
					<LogIn class="size-4.5 opacity-70" aria-hidden="true" />
					{m.nav_log_in()}
				</a>
			{/if}
		</div>
	</div>
{/if}

<!-- The padding under it is the phone's gesture area, where nothing can be tapped. -->
<nav
	class="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card lg:hidden"
	style="padding-bottom: env(safe-area-inset-bottom)"
	aria-label={m.nav_menu()}
>
	<div class="mx-auto flex max-w-2xl">
		{#each tabs as tab (tab.href)}
			{@const active = !open && tab.href === current}
			<a href={tab.href} aria-current={active ? 'page' : undefined} class="{TAB} {tint(active)}">
				<tab.icon class="size-5 shrink-0" aria-hidden="true" />
				<span class="max-w-full truncate">{tab.label}</span>
			</a>
		{/each}
		<button
			type="button"
			class="{TAB} {tint(open || !onTab)}"
			aria-expanded={open}
			onclick={() => (open = !open)}
		>
			<MenuIcon class="size-5 shrink-0" aria-hidden="true" />
			{m.nav_more()}
		</button>
	</div>
</nav>
