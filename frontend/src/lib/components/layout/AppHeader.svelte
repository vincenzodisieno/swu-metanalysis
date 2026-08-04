<script lang="ts">
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import LogOut from '@lucide/svelte/icons/log-out';
	import MenuIcon from '@lucide/svelte/icons/menu';
	import Shield from '@lucide/svelte/icons/shield';
	import Swords from '@lucide/svelte/icons/swords';
	import Trophy from '@lucide/svelte/icons/trophy';
	import Users from '@lucide/svelte/icons/users';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';
	import { authState } from '$lib/auth.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import ThemeToggle from '$lib/components/common/ThemeToggle.svelte';
	import LocaleToggle from '$lib/components/common/LocaleToggle.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Menu from '$lib/components/common/Menu.svelte';
	import MenuItem from '$lib/components/common/MenuItem.svelte';
	import { m } from '$lib/paraglide/messages';

	const navLinks = $derived(
		[
			{ href: resolve('/meta'), label: m.nav_meta(), icon: ChartColumn, show: true },
			{ href: resolve('/tournaments'), label: m.nav_tournaments(), icon: Trophy, show: true },
			{ href: resolve('/players'), label: m.nav_players(), icon: Swords, show: true },
			{
				href: resolve('/users'),
				label: m.nav_users(),
				icon: Users,
				show: permissionsState.has(PERMISSION_SLUGS.USERS_VIEW)
			},
			{
				href: resolve('/roles'),
				label: m.nav_roles(),
				icon: Shield,
				show: permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)
			},
			{
				href: resolve('/permissions'),
				label: m.nav_permissions(),
				icon: KeyRound,
				show: permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)
			},
			{
				href: resolve('/jobs'),
				label: m.nav_jobs(),
				icon: ListChecks,
				show: permissionsState.has(PERMISSION_SLUGS.JOBS_VIEW)
			}
		].filter((link) => link.show)
	);

	/*
	 * De-localized so /it/tournaments matches the unlocalized href, the same
	 * normalization the reroute hook does for routing (src/hooks.ts).
	 * Prefix match keeps the parent marked on detail routes like
	 * /tournaments/12.
	 */
	const currentPath = $derived(deLocalizeUrl(page.url).pathname);

	function isActive(href: string) {
		return currentPath === href || currentPath.startsWith(`${href}/`);
	}
</script>

<header
	class="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/60"
>
	<div class="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
		<a href={resolve('/')} class="font-semibold tracking-tight">{m.app_name()}</a>
		<div class="flex items-center gap-2">
			{#if !authState.initializing}
				{#if authState.isAuthenticated}
					<!-- Desktop: inline links -->
					<nav class="hidden items-center gap-2 sm:flex">
						{#each navLinks as link (link.href)}
							{@const active = isActive(link.href)}
							<Button
								variant="ghost"
								size="sm"
								href={link.href}
								aria-current={active ? 'page' : undefined}
								class={active ? 'text-primary hover:text-primary' : undefined}
							>
								{#snippet leadingIcon()}
									<link.icon class="size-4" aria-hidden="true" />
								{/snippet}
								{link.label}
							</Button>
						{/each}
						<Button variant="outline" size="sm" onclick={() => authState.logout()}>
							{#snippet leadingIcon()}
								<LogOut class="size-4" aria-hidden="true" />
							{/snippet}
							{m.nav_log_out()}
						</Button>
					</nav>

					<!-- Mobile: collapse into a menu -->
					<div class="sm:hidden">
						<Menu>
							{#snippet trigger({ toggle })}
								<Button variant="ghost" size="icon" aria-label={m.nav_menu()} onclick={toggle}>
									<MenuIcon class="size-5" aria-hidden="true" />
								</Button>
							{/snippet}
							{#snippet children({ close })}
								{#each navLinks as link (link.href)}
									{@const active = isActive(link.href)}
									<MenuItem href={link.href} onclick={close}>
										<link.icon class="size-4 shrink-0" aria-hidden="true" />
										<span class={active ? 'text-primary' : undefined}>{link.label}</span>
									</MenuItem>
								{/each}
								<MenuItem
									destructive
									onclick={() => {
										close();
										authState.logout();
									}}
								>
									<LogOut class="size-4 shrink-0" aria-hidden="true" />
									{m.nav_log_out()}
								</MenuItem>
							{/snippet}
						</Menu>
					</div>
				{:else}
					<Button variant="outline" size="sm" href={resolve('/login')}>{m.nav_log_in()}</Button>
				{/if}
			{/if}
			<LocaleToggle />
			<ThemeToggle />
		</div>
	</div>
</header>
