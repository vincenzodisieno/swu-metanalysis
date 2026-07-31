<script lang="ts">
	import { resolve } from '$app/paths';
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
			{ href: resolve('/dashboard'), label: m.nav_dashboard(), show: true },
			{
				href: resolve('/roles'),
				label: m.nav_roles(),
				show: permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)
			},
			{
				href: resolve('/permissions'),
				label: m.nav_permissions(),
				show: permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)
			},
			{
				href: resolve('/users'),
				label: m.nav_users(),
				show: permissionsState.has(PERMISSION_SLUGS.USERS_VIEW)
			},
			{
				href: resolve('/jobs'),
				label: m.nav_jobs(),
				show: permissionsState.has(PERMISSION_SLUGS.JOBS_VIEW)
			},
			{ href: resolve('/tournaments'), label: m.nav_tournaments(), show: true },
			{ href: resolve('/meta'), label: m.nav_meta(), show: true }
		].filter((link) => link.show)
	);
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
							<Button variant="ghost" size="sm" href={link.href}>{link.label}</Button>
						{/each}
						<Button variant="outline" size="sm" onclick={() => authState.logout()}>
							{m.nav_log_out()}
						</Button>
					</nav>

					<!-- Mobile: collapse into a menu -->
					<div class="sm:hidden">
						<Menu>
							{#snippet trigger({ toggle })}
								<Button variant="ghost" size="icon" aria-label={m.nav_menu()} onclick={toggle}>
									<svg
										xmlns="http://www.w3.org/2000/svg"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										stroke-width="2"
										stroke-linecap="round"
										class="h-5 w-5"
									>
										<line x1="3" y1="6" x2="21" y2="6" />
										<line x1="3" y1="12" x2="21" y2="12" />
										<line x1="3" y1="18" x2="21" y2="18" />
									</svg>
								</Button>
							{/snippet}
							{#snippet children({ close })}
								{#each navLinks as link (link.href)}
									<MenuItem href={link.href} onclick={close}>{link.label}</MenuItem>
								{/each}
								<MenuItem
									destructive
									onclick={() => {
										close();
										authState.logout();
									}}
								>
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
