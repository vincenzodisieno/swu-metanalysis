<script lang="ts">
	import LogOut from '@lucide/svelte/icons/log-out';
	import MenuIcon from '@lucide/svelte/icons/menu';
	import Settings from '@lucide/svelte/icons/settings';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';
	import { SECTION_ICONS } from '$lib/navigation';
	import logo from '$lib/assets/logo.svg';
	import { authState } from '$lib/auth.svelte';
	import { permissionsState } from '$lib/permissions.svelte';
	import { PERMISSION_SLUGS } from '$shared/permissions';
	import ThemeToggle from '$lib/components/common/ThemeToggle.svelte';
	import LocaleToggle from '$lib/components/common/LocaleToggle.svelte';
	import Button from '$lib/components/common/Button.svelte';
	import Menu from '$lib/components/common/Menu.svelte';
	import MenuItem from '$lib/components/common/MenuItem.svelte';
	import { m } from '$lib/paraglide/messages';

	const primaryLinks = $derived(
		[
			{ href: resolve('/meta'), label: m.nav_meta(), icon: SECTION_ICONS['/meta'], show: true },
			{
				href: resolve('/matchups'),
				label: m.nav_matchups(),
				icon: SECTION_ICONS['/matchups'],
				show: true
			},
			{
				href: resolve('/decklists'),
				label: m.nav_decklists(),
				icon: SECTION_ICONS['/decklists'],
				show: true
			},
			{
				href: resolve('/tournaments'),
				label: m.nav_tournaments(),
				icon: SECTION_ICONS['/tournaments'],
				show: true
			},
			{
				href: resolve('/players'),
				label: m.nav_players(),
				icon: SECTION_ICONS['/players'],
				show: true
			},
			{ href: resolve('/cards'), label: m.nav_catalog(), icon: SECTION_ICONS['/cards'], show: true }
		].filter((link) => link.show)
	);

	// Users/Roles/Permissions/Jobs are grouped under one "System" menu so the
	// desktop nav doesn't grow one item per admin resource.
	const systemLinks = $derived(
		[
			{
				href: resolve('/users'),
				label: m.nav_users(),
				icon: SECTION_ICONS['/users'],
				show: permissionsState.has(PERMISSION_SLUGS.USERS_VIEW)
			},
			{
				href: resolve('/roles'),
				label: m.nav_roles(),
				icon: SECTION_ICONS['/roles'],
				show: permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)
			},
			{
				href: resolve('/permissions'),
				label: m.nav_permissions(),
				icon: SECTION_ICONS['/permissions'],
				show: permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)
			},
			{
				href: resolve('/jobs'),
				label: m.nav_jobs(),
				icon: SECTION_ICONS['/jobs'],
				show: permissionsState.has(PERMISSION_SLUGS.JOBS_VIEW)
			},
			{
				href: resolve('/plans'),
				label: m.plans_title(),
				icon: SECTION_ICONS['/plans'],
				show: permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)
			}
		].filter((link) => link.show)
	);

	const navLinks = $derived([...primaryLinks, ...systemLinks]);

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

	const systemActive = $derived(systemLinks.some((link) => isActive(link.href)));

	/*
	 * The inline nav must never spill out of the header row. A hidden clone
	 * (navMeasureEl) reports the width the inline nav would need; when that
	 * exceeds the space actually available we silently fall back to the burger
	 * menu at any viewport width, not just below the sm breakpoint.
	 *
	 * Available space is derived from the VIEWPORT, never from the header
	 * row's own clientWidth: any page content that overflows horizontally
	 * (a wide table, a tab strip) widens the row's containing block, which
	 * would report space that isn't really on screen and keep the nav
	 * expanded while the page grows a scrollbar.
	 */
	const ROW_MAX_WIDTH_PX = 1024; // max-w-5xl
	const ROW_PADDING_PX = 24; // sm:px-6, the padding in effect once the inline nav can show
	const NAV_ROW_GAP_PX = 8;
	let logoEl = $state<HTMLElement>();
	let togglesEl = $state<HTMLElement>();
	let navMeasureEl = $state<HTMLElement>();
	let compactNav = $state(false);

	$effect(() => {
		if (!logoEl || !togglesEl || !navMeasureEl) return;
		const logo = logoEl;
		const toggles = togglesEl;
		const measure = navMeasureEl;

		const checkFit = () => {
			const viewport = document.documentElement.clientWidth;
			const row = Math.min(viewport, ROW_MAX_WIDTH_PX) - ROW_PADDING_PX * 2;
			const available = row - logo.offsetWidth - toggles.offsetWidth - NAV_ROW_GAP_PX * 2;
			compactNav = measure.offsetWidth > available;
		};

		checkFit();
		const observer = new ResizeObserver(checkFit);
		observer.observe(document.documentElement);
		return () => observer.disconnect();
	});
</script>

<!-- z-30 keeps the header above in-page sticky elements: a pinned table column
	 is z-20 and would otherwise scroll over the nav. -->
<header
	class="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/60"
>
	<div class="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
		<a
			bind:this={logoEl}
			href={resolve('/')}
			class="flex items-center gap-2 font-semibold tracking-tight"
		>
			<img src={logo} alt="" class="size-6 shrink-0" aria-hidden="true" />
			{m.app_name()}
		</a>
		<div class="flex items-center gap-2">
			{#if !authState.initializing}
				{#if authState.isAuthenticated}
					<!--
						Hidden clone of the inline nav, used only to measure whether it
						would fit. The wrapper is fixed + zero-size + overflow-hidden so
						it can never extend the page's scrollable area (a fixed element
						with visibility:hidden alone still counts toward viewport
						overflow); the nav inside stays unconstrained so its own
						offsetWidth reports the natural, unclipped width.
					-->
					<div
						aria-hidden="true"
						class="pointer-events-none invisible fixed top-0 left-0 h-0 w-0 overflow-hidden"
					>
						<!-- w-max: the wrapper is 0-wide, so without it this flex row would
						     collapse and report a needed width of ~0, and the nav would never compact -->
						<nav bind:this={navMeasureEl} class="flex w-max items-center gap-2 whitespace-nowrap">
							{#each primaryLinks as link (link.href)}
								<Button variant="ghost" size="sm">
									{#snippet leadingIcon()}
										<link.icon class="size-4" aria-hidden="true" />
									{/snippet}
									{link.label}
								</Button>
							{/each}
							{#if systemLinks.length > 0}
								<Button variant="ghost" size="sm">
									{#snippet leadingIcon()}
										<Settings class="size-4" aria-hidden="true" />
									{/snippet}
									{m.nav_system()}
								</Button>
							{/if}
							<Button variant="outline" size="sm">
								{#snippet leadingIcon()}
									<LogOut class="size-4" aria-hidden="true" />
								{/snippet}
								{m.nav_log_out()}
							</Button>
						</nav>
					</div>

					<!-- Desktop: inline links -->
					<nav class={compactNav ? 'hidden' : 'hidden items-center gap-2 sm:flex'}>
						{#each primaryLinks as link (link.href)}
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
						{#if systemLinks.length > 0}
							<Menu>
								{#snippet trigger({ toggle })}
									<Button
										variant="ghost"
										size="sm"
										onclick={toggle}
										aria-current={systemActive ? 'page' : undefined}
										class={systemActive ? 'text-primary hover:text-primary' : undefined}
									>
										{#snippet leadingIcon()}
											<Settings class="size-4" aria-hidden="true" />
										{/snippet}
										{m.nav_system()}
									</Button>
								{/snippet}
								{#snippet children({ close })}
									{#each systemLinks as link (link.href)}
										{@const active = isActive(link.href)}
										<MenuItem href={link.href} onclick={close}>
											<link.icon class="size-4 shrink-0" aria-hidden="true" />
											<span class={active ? 'text-primary' : undefined}>{link.label}</span>
										</MenuItem>
									{/each}
								{/snippet}
							</Menu>
						{/if}
						<Button variant="outline" size="sm" onclick={() => authState.logout()}>
							{#snippet leadingIcon()}
								<LogOut class="size-4" aria-hidden="true" />
							{/snippet}
							{m.nav_log_out()}
						</Button>
					</nav>

					<!-- Mobile, or desktop when the inline nav wouldn't fit: collapse into a menu -->
					<div class={compactNav ? 'block' : 'sm:hidden'}>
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
			<div bind:this={togglesEl} class="flex items-center gap-2">
				<LocaleToggle />
				<ThemeToggle />
			</div>
		</div>
	</div>
</header>
