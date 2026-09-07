<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import LogIn from '@lucide/svelte/icons/log-in';
	import LogOut from '@lucide/svelte/icons/log-out';
	import PanelLeftClose from '@lucide/svelte/icons/panel-left-close';
	import PanelLeftOpen from '@lucide/svelte/icons/panel-left-open';
	import { resolve } from '$lib/paths';
	import { page } from '$app/state';
	import { deLocalizeUrl } from '$lib/paraglide/runtime';
	import { activeHref } from '$lib/navigation';
	import { navGroups } from '$lib/nav-groups.svelte';
	import { sidebarState } from '$lib/sidebar.svelte';
	import { createRoomy } from '$lib/viewport.svelte';
	import { authState } from '$lib/auth.svelte';
	import logo from '$lib/assets/logo.svg';
	import ThemeToggle from '$lib/components/common/ThemeToggle.svelte';
	import LocaleToggle from '$lib/components/common/LocaleToggle.svelte';
	import { m } from '$lib/paraglide/messages';

	/**
	 * The navigation as a column beside the page, on the screens that have the
	 * width to spare.
	 *
	 * A row across the top was costing twice: horizontally it had eleven
	 * destinations competing for the same 1280px the content is capped at, so
	 * every new section made the others harder to find - and vertically it took a
	 * band off the top of a page whose whole job is to show a table. A column uses
	 * the margin that a centred layout was throwing away on a wide screen, and it
	 * grows downwards, which is the direction there is always more of.
	 *
	 * Collapsible to icons for the reader who would rather have the pixels, and
	 * remembered, because that is a decision about how somebody works.
	 *
	 * Below 1024px this is not rendered at all: a column of navigation on a tablet
	 * held in portrait is a quarter of the data gone. There the top bar and the
	 * row of thumb-sized tabs at the bottom stay exactly as they were.
	 */
	const roomy = createRoomy();

	const groups = $derived(navGroups());

	const currentPath = $derived(deLocalizeUrl(page.url).pathname);

	/** One entry marked, never two; the longest match wins. See activeHref. */
	const current = $derived(
		activeHref(
			currentPath,
			groups.flatMap((group) => group.links.map((link) => link.href))
		)
	);

	const isActive = (href: string) => href === current;
	const groupActive = (group: { links: { href: string }[] }) =>
		group.links.some((link) => isActive(link.href));

	/*
	 * The group holding the page being read unfolds itself.
	 *
	 * Arriving on `/unresolved-cards` from a link with the System group folded
	 * left the column marking nothing at all, which reads as "this page is not in
	 * the navigation" rather than "the entry is one click away".
	 */
	$effect(() => {
		const holder = groups.find((group) => group.links.length > 1 && groupActive(group));
		if (holder) sidebarState.expand(holder.key);
	});

	const signedIn = $derived(authState.isAuthenticated);
	const accountLabel = $derived(signedIn ? m.nav_log_out() : m.nav_log_in());
	const AccountIcon = $derived(signedIn ? LogOut : LogIn);
	// Signing out is an action, not a destination; signing in is a page. One
	// control either way, because to a reader they are the same corner.
	const accountHref = $derived(signedIn ? undefined : resolve('/login'));

	const WIDE_PX = 256;
	const NARROW_PX = 64;

	/**
	 * Every row of the column, at whichever width it is.
	 *
	 * Folded to icons the rows used to keep the padding they have when there is a
	 * label beside them, so each icon sat 10px from the left edge of a 64px
	 * column while the button that unfolds it was centred - a stack that looked
	 * askew, with hover shapes of three different widths. Collapsed they are all
	 * one centred square; open they are all one full-width row. Written once so
	 * the two states cannot drift.
	 */
	const row = $derived(
		sidebarState.open
			? 'flex min-h-10 items-center gap-3 rounded px-2.5 text-sm'
			: 'mx-auto flex size-10 items-center justify-center rounded text-sm'
	);

	const QUIET = 'text-muted-foreground hover:bg-accent/50 hover:text-foreground';
	const CURRENT = 'bg-accent font-medium text-foreground';

	/*
	 * The width the page has to leave for the column, published rather than
	 * duplicated: the layout needs the same number to pad itself with, and a
	 * constant written in two files is a constant that will disagree with itself
	 * the first time either changes. The same contract BottomNav has with
	 * `--app-bottom-inset`.
	 */
	$effect(() => {
		const root = document.documentElement;
		if (!roomy.current) {
			root.style.removeProperty('--app-sidebar');
			return;
		}
		root.style.setProperty('--app-sidebar', `${sidebarState.open ? WIDE_PX : NARROW_PX}px`);
		return () => root.style.removeProperty('--app-sidebar');
	});
</script>

{#if roomy.current}
	<!-- Fixed rather than sticky: the column is the chrome of the whole app, and
		 a reader scrolled to the bottom of four hundred archetypes should not have
		 to come back up to change section. -->
	<aside
		class="fixed inset-y-0 left-0 z-30 flex flex-col border-r border-border bg-card/40 transition-[width] duration-150"
		style="width: {sidebarState.open ? WIDE_PX : NARROW_PX}px"
		aria-label={m.nav_menu()}
	>
		<!-- Folded, the head is the one control that unfolds it again: a 64px
			 column has room for the mark or for a button, and a reader who has just
			 hidden the labels is looking for the way back, not for the home page. -->
		<div
			class="flex h-14 shrink-0 items-center border-b border-border {sidebarState.open
				? 'gap-2 px-3'
				: 'justify-center'}"
		>
			{#if sidebarState.open}
				<a
					href={resolve('/')}
					class="flex min-w-0 items-center gap-2 font-semibold tracking-tight"
					title={m.app_name()}
				>
					<img src={logo} alt="" class="size-6 shrink-0" aria-hidden="true" />
					<span class="truncate">{m.app_name()}</span>
				</a>
				<button
					type="button"
					class="ml-auto flex size-8 shrink-0 items-center justify-center rounded {QUIET}"
					aria-label={m.nav_collapse()}
					onclick={() => sidebarState.toggle()}
				>
					<PanelLeftClose class="size-4" aria-hidden="true" />
				</button>
			{:else}
				<button
					type="button"
					class="flex size-10 items-center justify-center rounded {QUIET}"
					aria-label={m.nav_expand()}
					onclick={() => sidebarState.toggle()}
				>
					<PanelLeftOpen class="size-4" aria-hidden="true" />
				</button>
			{/if}
		</div>

		<nav class="scrollbar-visible flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-2">
			{#each groups as group (group.key)}
				{#if group.links.length === 1}
					{@const link = group.links[0]}
					<!-- eslint-disable svelte/no-navigation-without-resolve -- every href in nav-groups is already a resolve() call; the rule cannot see through the array -->
					<a
						href={link.href}
						class="{row} {isActive(link.href) ? CURRENT : QUIET}"
						aria-current={isActive(link.href) ? 'page' : undefined}
						title={sidebarState.open ? undefined : group.label}
					>
						<group.icon class="size-4 shrink-0" aria-hidden="true" />
						{#if sidebarState.open}<span class="truncate">{group.label}</span>{/if}
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{:else}
					<!-- A group is a disclosure, not a link: it has no page of its own,
						 and folded to icons the whole column is a set of buttons that
						 open it again before they show anything. -->
					<button
						type="button"
						class="{row} text-left {groupActive(group) ? 'text-foreground' : ''} {QUIET}"
						aria-expanded={sidebarState.open && sidebarState.expanded(group.key)}
						title={sidebarState.open ? undefined : group.label}
						onclick={() => {
							sidebarState.show();
							sidebarState.toggleGroup(group.key);
						}}
					>
						<group.icon class="size-4 shrink-0" aria-hidden="true" />
						{#if sidebarState.open}
							<span class="truncate">{group.label}</span>
							{#if sidebarState.expanded(group.key)}
								<ChevronDown class="ml-auto size-4 shrink-0" aria-hidden="true" />
							{:else}
								<ChevronRight class="ml-auto size-4 shrink-0" aria-hidden="true" />
							{/if}
						{/if}
					</button>

					{#if sidebarState.open && sidebarState.expanded(group.key)}
						<!-- The rule down the left is what says these belong to the entry
							 above rather than to the column. -->
						<div class="ml-5 flex flex-col gap-0.5 border-l border-border pl-2">
							{#each group.links as link (link.href)}
								<!-- eslint-disable svelte/no-navigation-without-resolve -- every href in nav-groups is already a resolve() call; the rule cannot see through the array -->
								<a
									href={link.href}
									class="flex min-h-9 items-center gap-2.5 rounded px-2 text-sm {isActive(link.href)
										? 'bg-accent font-medium text-foreground'
										: 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'}"
									aria-current={isActive(link.href) ? 'page' : undefined}
								>
									<link.icon class="size-3.5 shrink-0" aria-hidden="true" />
									<span class="truncate">{link.label}</span>
								</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							{/each}
						</div>
					{/if}
				{/if}
			{/each}
		</nav>

		<!-- The account and the two toggles: everything that used to live in the
			 top right corner, at the bottom of the column where a reader looks for
			 the settings of the thing they are in. -->
		<div class="flex shrink-0 flex-col gap-1 border-t border-border p-2">
			{#if accountHref}
				<a
					href={accountHref}
					class="{row} {QUIET}"
					title={sidebarState.open ? undefined : accountLabel}
				>
					<AccountIcon class="size-4 shrink-0" aria-hidden="true" />
					{#if sidebarState.open}<span class="truncate">{accountLabel}</span>{/if}
				</a>
			{:else}
				<button
					type="button"
					class="{row} text-left {QUIET}"
					title={sidebarState.open ? undefined : accountLabel}
					onclick={() => authState.logout()}
				>
					<AccountIcon class="size-4 shrink-0" aria-hidden="true" />
					{#if sidebarState.open}<span class="truncate">{accountLabel}</span>{/if}
				</button>
			{/if}
			<!-- Side by side where there is room for two, stacked where there is room
				 for one - and folded, held to the same 2.5rem square as every row
				 above: the two carry padding of their own, which left them wider than
				 the icons they sit under. -->
			<div
				class="flex items-center gap-1 {sidebarState.open
					? 'px-1'
					: 'flex-col justify-center [&>*]:size-10 [&>*]:justify-center [&>*]:px-0'}"
			>
				<LocaleToggle />
				<ThemeToggle />
			</div>
		</div>
	</aside>
{/if}
