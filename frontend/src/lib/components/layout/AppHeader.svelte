<script lang="ts">
	import LogIn from '@lucide/svelte/icons/log-in';
	import LogOut from '@lucide/svelte/icons/log-out';
	import MenuIcon from '@lucide/svelte/icons/menu';
	import Settings from '@lucide/svelte/icons/settings';
	import { resolve } from '$lib/paths';
	import { page } from '$app/state';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';
	import { activeHref, isBottomNavPath, SECTION_ICONS } from '$lib/navigation';
	import { createCompact } from '$lib/viewport.svelte';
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

	/**
	 * The nav in sections rather than one flat row.
	 *
	 * Flat, it needed 861px of the row before the logo and the toggles take their
	 * share, so it collapsed into the burger at every width - every link hidden
	 * behind a click, on a 27-inch screen.
	 *
	 * Grouped by the question each page answers, which is also how the guide is
	 * organised, and ordered by what kind of answer it is: first the ones this
	 * app computes - the standings, the matrix, the week - then the page that
	 * says how it computed them, then the archive they were computed from, and
	 * the writing last.
	 *
	 * The order is the rule rather than the accident of when each section was
	 * built: "Weekly" arrived last and landing it at the end put a computed page
	 * after the catalog and the news, which is not where anybody would look.
	 *
	 * A group of one renders as a plain link: wrapping a single destination in a
	 * menu would cost a click and teach nothing. That is why the standings and
	 * the matchup matrix are two entries rather than one menu of four: the trend
	 * and card-usage pages read off the standings and are one click from it, so
	 * they stay buttons on that page, while the matrix answers a question of its
	 * own and is worth a nav entry of its own.
	 */
	const navGroups = $derived(
		[
			{
				key: 'dashboard',
				label: m.dashboard_title(),
				icon: SECTION_ICONS['/'],
				links: [
					{
						href: resolve('/'),
						label: m.dashboard_title(),
						icon: SECTION_ICONS['/']
					}
				]
			},
			{
				key: 'meta',
				label: m.nav_meta(),
				icon: SECTION_ICONS['/meta'],
				links: [
					{ href: resolve('/meta'), label: m.nav_meta_standings(), icon: SECTION_ICONS['/meta'] }
				]
			},
			{
				key: 'matchups',
				label: m.nav_matchups(),
				icon: SECTION_ICONS['/matchups'],
				links: [
					{ href: resolve('/matchups'), label: m.nav_matchups(), icon: SECTION_ICONS['/matchups'] }
				]
			},
			{
				key: 'weekly',
				label: m.nav_weekly(),
				icon: SECTION_ICONS['/weekly'],
				links: [{ href: resolve('/weekly'), label: m.nav_weekly(), icon: SECTION_ICONS['/weekly'] }]
			},
			{
				key: 'method',
				label: m.nav_method(),
				icon: SECTION_ICONS['/method'],
				links: [{ href: resolve('/method'), label: m.nav_method(), icon: SECTION_ICONS['/method'] }]
			},
			{
				key: 'results',
				label: m.nav_results(),
				icon: SECTION_ICONS['/tournaments'],
				links: [
					{
						href: resolve('/decklists'),
						label: m.nav_decklists(),
						icon: SECTION_ICONS['/decklists']
					},
					{
						href: resolve('/tournaments'),
						label: m.nav_tournaments(),
						icon: SECTION_ICONS['/tournaments']
					},
					{ href: resolve('/players'), label: m.nav_players(), icon: SECTION_ICONS['/players'] },
					{
						href: resolve('/organizers'),
						label: m.nav_organizers(),
						icon: SECTION_ICONS['/organizers'],
						// The only entry in this group that is not public: the page
						// carries contact addresses, so it stays behind a session. Hidden
						// rather than shown-and-refused, because a nav entry that answers
						// with a login form is a nav entry that lied.
						show: authState.isAuthenticated
					}
				].filter((link) => !('show' in link) || link.show)
			},
			{
				key: 'cards',
				label: m.nav_catalog(),
				icon: SECTION_ICONS['/cards'],
				links: [{ href: resolve('/cards'), label: m.nav_catalog(), icon: SECTION_ICONS['/cards'] }]
			},
			{
				key: 'news',
				label: m.news_title(),
				icon: SECTION_ICONS['/news'],
				links: [
					{ href: resolve('/news'), label: m.news_title(), icon: SECTION_ICONS['/news'] },
					{
						href: resolve('/releases'),
						label: m.releases_title(),
						icon: SECTION_ICONS['/releases']
					}
				]
			},
			{
				key: 'system',
				label: m.nav_system(),
				icon: Settings,
				links: [
					{
						href: resolve('/users'),
						label: m.nav_users(),
						icon: SECTION_ICONS['/users'],
						show: permissionsState.has(PERMISSION_SLUGS.USERS_VIEW)
					},
					{
						href: resolve('/sign-ins'),
						label: m.nav_sign_ins(),
						icon: SECTION_ICONS['/sign-ins'],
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
						href: resolve('/unresolved-cards'),
						label: m.nav_unresolved(),
						icon: SECTION_ICONS['/unresolved-cards'],
						show: permissionsState.has(PERMISSION_SLUGS.CARDS_AUDIT)
					},
					{
						href: resolve('/format-changes'),
						label: m.nav_format_changes(),
						icon: SECTION_ICONS['/format-changes'],
						show: permissionsState.has(PERMISSION_SLUGS.FORMAT_CHANGES_MANAGE)
					},
					{
						href: resolve('/plans'),
						label: m.plans_title(),
						icon: SECTION_ICONS['/plans'],
						show: permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)
					}
				].filter((link) => link.show !== false)
			}
		].filter((group) => group.links.length > 0)
	);

	/*
	 * The last entry in the nav is about the account, and there are two of them:
	 * leaving, and arriving. Signing in is a destination like any other now that
	 * the pages behind it are not - so it sits where the log-out sits, in the
	 * same row, rather than replacing the whole nav with a single button.
	 */
	const signedIn = $derived(authState.isAuthenticated);
	const accountLabel = $derived(signedIn ? m.nav_log_out() : m.nav_log_in());
	const AccountIcon = $derived(signedIn ? LogOut : LogIn);

	/*
	 * De-localized so /it/tournaments matches the unlocalized href, the same
	 * normalization the reroute hook does for routing (src/hooks.ts).
	 */
	const currentPath = $derived(deLocalizeUrl(page.url).pathname);

	/*
	 * One entry is marked, never two. Every destination in the nav is compared
	 * at once and the longest match wins, so `/meta/trend` marks *Over time*
	 * alone - a plain prefix test also lit the *Standings* entry above it, and a
	 * nav claiming the reader is on two pages says nothing about either. A
	 * detail route still marks its list, because `/tournaments` is the longest
	 * match `/tournaments/12` has.
	 */
	const current = $derived(
		activeHref(
			currentPath,
			navGroups.flatMap((group) => group.links.map((link) => link.href))
		)
	);

	const isActive = (href: string) => href === current;

	const groupActive = (group: { links: { href: string }[] }) =>
		group.links.some((link) => isActive(link.href));

	/**
	 * What the burger lists on a phone: everything the bottom bar does not
	 * already carry.
	 *
	 * The full list is sixteen links for an admin account, which on an iPhone is
	 * a panel taller than the screen - and a floating panel that cannot fit has
	 * nowhere to be moved to, so on a smaller handset the last entries and the
	 * log-out sit off the bottom edge with no way to reach them. Five of those
	 * links are a thumb away in the bar at the bottom of every page, so on a
	 * phone the menu is what the bar is not.
	 *
	 * Only on the narrow breakpoint: the bar is `sm:hidden`, so above it the
	 * burger is once again the only way to anything and has to list all of it.
	 */
	const compact = createCompact();

	const menuGroups = $derived(
		compact.current
			? navGroups
					.map((group) => ({
						...group,
						links: group.links.filter((link) => !isBottomNavPath(link.href))
					}))
					.filter((group) => group.links.length > 0)
			: navGroups
	);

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
	const ROW_MAX_WIDTH_PX = 1280; // max-w-7xl, the width <main> is capped at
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
	<div class="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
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
						{#each navGroups as group (group.key)}
							<Button variant="ghost" size="sm">
								{#snippet leadingIcon()}
									<group.icon class="size-4" aria-hidden="true" />
								{/snippet}
								{group.label}
							</Button>
						{/each}
						<Button variant="outline" size="sm">
							{#snippet leadingIcon()}
								<AccountIcon class="size-4" aria-hidden="true" />
							{/snippet}
							{accountLabel}
						</Button>
					</nav>
				</div>

				<!-- Desktop: inline links -->
				<nav class={compactNav ? 'hidden' : 'hidden items-center gap-2 sm:flex'}>
					{#each navGroups as group (group.key)}
						{@const active = groupActive(group)}
						{#if group.links.length === 1}
							<Button
								variant="ghost"
								size="sm"
								href={group.links[0].href}
								aria-current={active ? 'page' : undefined}
								class={active ? 'text-primary hover:text-primary' : undefined}
							>
								{#snippet leadingIcon()}
									<group.icon class="size-4" aria-hidden="true" />
								{/snippet}
								{group.label}
							</Button>
						{:else}
							<Menu>
								{#snippet trigger({ toggle })}
									<Button
										variant="ghost"
										size="sm"
										onclick={toggle}
										aria-current={active ? 'page' : undefined}
										class={active ? 'text-primary hover:text-primary' : undefined}
									>
										{#snippet leadingIcon()}
											<group.icon class="size-4" aria-hidden="true" />
										{/snippet}
										{group.label}
									</Button>
								{/snippet}
								{#snippet children({ close })}
									{#each group.links as link (link.href)}
										<MenuItem href={link.href} onclick={close}>
											<link.icon class="size-4 shrink-0" aria-hidden="true" />
											<span class={isActive(link.href) ? 'text-primary' : undefined}>
												{link.label}
											</span>
										</MenuItem>
									{/each}
								{/snippet}
							</Menu>
						{/if}
					{/each}
					<Button
						variant="outline"
						size="sm"
						href={signedIn ? undefined : resolve('/login')}
						onclick={signedIn ? () => authState.logout() : undefined}
					>
						{#snippet leadingIcon()}
							<AccountIcon class="size-4" aria-hidden="true" />
						{/snippet}
						{accountLabel}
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
							{#each menuGroups as group, index (group.key)}
								<!-- The group's name as a heading rather than a nested menu:
										 a phone has the room to list everything, and a submenu
										 would hide the same links behind a second tap. -->
								{#if group.links.length > 1}
									<div
										class="px-3 pt-2 pb-1 text-[0.7rem] font-medium tracking-wide text-muted-foreground uppercase"
									>
										{group.label}
									</div>
								{:else if index > 0}
									<!-- A group of one has no heading to separate it, so without
											 a rule it reads as the last item of the group above. -->
									<div class="my-1 border-t border-border"></div>
								{/if}
								{#each group.links as link (link.href)}
									<MenuItem href={link.href} onclick={close}>
										<link.icon class="size-4 shrink-0" aria-hidden="true" />
										<span class={isActive(link.href) ? 'text-primary' : undefined}>
											{link.label}
										</span>
									</MenuItem>
								{/each}
							{/each}
							{#if signedIn}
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
							{:else}
								<MenuItem href={resolve('/login')} onclick={close}>
									<LogIn class="size-4 shrink-0" aria-hidden="true" />
									{m.nav_log_in()}
								</MenuItem>
							{/if}
						{/snippet}
					</Menu>
				</div>
			{/if}
			<div bind:this={togglesEl} class="flex items-center gap-2">
				<LocaleToggle />
				<ThemeToggle />
			</div>
		</div>
	</div>
</header>
