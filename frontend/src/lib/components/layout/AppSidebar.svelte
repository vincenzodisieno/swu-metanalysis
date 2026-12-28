<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import LogIn from '@lucide/svelte/icons/log-in';
	import LogOut from '@lucide/svelte/icons/log-out';
	import PanelLeftClose from '@lucide/svelte/icons/panel-left-close';
	import PanelLeftOpen from '@lucide/svelte/icons/panel-left-open';
	import Search from '@lucide/svelte/icons/search';
	import { resolve } from '$lib/paths';
	import { page } from '$app/state';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';
	import { activeHref } from '$lib/navigation';
	import { navGroups, type NavGroup } from '$lib/nav-groups.svelte';
	import { sidebarState } from '$lib/sidebar.svelte';
	import { searchState } from '$lib/search.svelte';
	import { authState } from '$lib/auth.svelte';
	import logo from '$lib/assets/logo.svg';
	import ThemeToggle from '$lib/components/common/ThemeToggle.svelte';
	import LocaleToggle from '$lib/components/common/LocaleToggle.svelte';
	import PriceSettings from '$lib/components/common/PriceSettings.svelte';
	import { m } from '$lib/paraglide/messages';

	/**
	 * The navigation as a column beside the page, from 1024px up.
	 *
	 * Always in the document and shown by CSS: drawn by script once the width was
	 * known, the page arrived without a menu and then moved sideways to make room for
	 * one. Folding it is a class on the root element for the same reason; the labels
	 * are hidden by the `folded:` variant and not taken out.
	 */
	const groups = $derived(navGroups());

	const currentPath = $derived(deLocalizeUrl(page.url).pathname);

	/** One entry marked, never two; the longest match wins. See activeHref. */
	const current = $derived(
		activeHref(
			currentPath,
			groups.flatMap((group) => group.links.map((link) => link.href))
		)
	);

	/** Ten administrative entries would push the ones everybody uses off the screen. */
	const foldable = (group: NavGroup) => group.key === 'system';
	const unfolded = (group: NavGroup) =>
		!foldable(group) ||
		sidebarState.expanded(group.key) ||
		group.links.some((link) => link.href === current);

	const signedIn = $derived(authState.isAuthenticated);

	const ROW =
		'flex min-h-8 items-center gap-2.5 rounded-md px-2.5 text-sm folded:mx-auto folded:size-10 folded:justify-center folded:px-0';
	const QUIET = 'text-muted-foreground hover:bg-accent/60 hover:text-foreground';
	const CURRENT = 'bg-accent font-medium text-foreground';
</script>

<aside
	class="fixed inset-y-0 left-0 z-30 hidden w-[var(--app-sidebar)] flex-col border-r border-border bg-card transition-[width] duration-150 lg:flex"
	aria-label={m.nav_menu()}
>
	<div class="flex h-13 shrink-0 items-center gap-2 px-3 folded:justify-center folded:px-0">
		<a
			href={resolve('/')}
			class="flex min-w-0 items-center gap-2 font-display text-lg font-semibold folded:hidden"
		>
			<img src={logo} alt="" class="size-6 shrink-0" aria-hidden="true" />
			<span class="truncate">{m.app_name()}</span>
		</a>
		<button
			type="button"
			class="ml-auto flex size-8 shrink-0 items-center justify-center rounded-md folded:ml-0 folded:size-10 {QUIET}"
			aria-label={sidebarState.open ? m.nav_collapse() : m.nav_expand()}
			onclick={() => sidebarState.toggle()}
		>
			<PanelLeftClose class="size-4 folded:hidden" aria-hidden="true" />
			<PanelLeftOpen class="hidden size-4 folded:block" aria-hidden="true" />
		</button>
	</div>

	<div class="px-2 pb-2">
		<button
			type="button"
			class="flex h-9 w-full items-center gap-2 rounded-md border border-border bg-background px-2.5 text-sm text-muted-foreground hover:border-muted-foreground/50 folded:mx-auto folded:size-10 folded:justify-center folded:border-0 folded:bg-transparent folded:px-0"
			aria-label={m.nav_search()}
			title={m.nav_search()}
			onclick={() => searchState.open()}
		>
			<Search class="size-4 shrink-0" aria-hidden="true" />
			<span class="folded:hidden">{m.nav_search()}</span>
			<kbd class="ml-auto font-sans text-xs opacity-70 folded:hidden">Ctrl K</kbd>
		</button>
	</div>

	<nav class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2 pb-3">
		{#each groups as group (group.key)}
			<div class="flex flex-col gap-px folded:border-t folded:border-border folded:pt-2">
				{#if foldable(group)}
					<button
						type="button"
						class="flex min-h-7 items-center justify-between px-2.5 text-xs text-muted-foreground hover:text-foreground folded:hidden"
						aria-expanded={unfolded(group)}
						onclick={() => sidebarState.toggleGroup(group.key)}
					>
						{group.label}
						<ChevronDown
							class="size-3.5 transition-transform {unfolded(group) ? '' : '-rotate-90'}"
							aria-hidden="true"
						/>
					</button>
				{:else}
					<p class="px-2.5 pb-1 text-xs text-muted-foreground folded:hidden">{group.label}</p>
				{/if}
				{#if unfolded(group)}
					{#each group.links as link (link.href)}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- every href in nav-groups is already a resolve() call; the rule cannot see through the array -->
						<a
							href={link.href}
							class="{ROW} {link.href === current ? CURRENT : QUIET}"
							aria-current={link.href === current ? 'page' : undefined}
							title={link.label}
						>
							<link.icon
								class="size-4 shrink-0 {link.href === current ? 'text-primary' : ''}"
								aria-hidden="true"
							/>
							<span class="truncate folded:hidden">{link.label}</span>
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{/each}
				{/if}
			</div>
		{/each}
	</nav>

	<div class="flex shrink-0 flex-col gap-1 border-t border-border p-2 folded:items-center">
		{#if signedIn}
			<button
				type="button"
				class="{ROW} {QUIET}"
				title={m.nav_log_out()}
				onclick={() => authState.logout()}
			>
				<LogOut class="size-4 shrink-0" aria-hidden="true" />
				<span class="truncate folded:hidden">{m.nav_log_out()}</span>
			</button>
		{:else}
			<a href={resolve('/login')} class="{ROW} {QUIET}" title={m.nav_log_in()}>
				<LogIn class="size-4 shrink-0" aria-hidden="true" />
				<span class="truncate folded:hidden">{m.nav_log_in()}</span>
			</a>
		{/if}
		<div class="flex items-center gap-1 folded:flex-col">
			<LocaleToggle />
			<PriceSettings />
			<ThemeToggle />
		</div>
	</div>
</aside>
