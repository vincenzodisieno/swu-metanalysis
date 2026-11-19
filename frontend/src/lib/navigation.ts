import ChartColumn from '@lucide/svelte/icons/chart-column';
import CreditCard from '@lucide/svelte/icons/credit-card';
import Gavel from '@lucide/svelte/icons/gavel';
import Heart from '@lucide/svelte/icons/heart';
import ListOrdered from '@lucide/svelte/icons/list-ordered';
import ClipboardList from '@lucide/svelte/icons/clipboard-list';
import FileInput from '@lucide/svelte/icons/file-input';
import KeyRound from '@lucide/svelte/icons/key-round';
import DoorOpen from '@lucide/svelte/icons/door-open';
import Layers from '@lucide/svelte/icons/layers';
import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
import ListChecks from '@lucide/svelte/icons/list-checks';
import LogIn from '@lucide/svelte/icons/log-in';
import Newspaper from '@lucide/svelte/icons/newspaper';
import Sigma from '@lucide/svelte/icons/sigma';
import CalendarDays from '@lucide/svelte/icons/calendar-days';
import Store from '@lucide/svelte/icons/store';
import MapPin from '@lucide/svelte/icons/map-pin';
import ScrollText from '@lucide/svelte/icons/scroll-text';
import Rocket from '@lucide/svelte/icons/rocket';
import SearchX from '@lucide/svelte/icons/search-x';
import Shield from '@lucide/svelte/icons/shield';
import Swords from '@lucide/svelte/icons/swords';
import Tags from '@lucide/svelte/icons/tags';
import TrendingUp from '@lucide/svelte/icons/trending-up';
import Crosshair from '@lucide/svelte/icons/crosshair';
import Trophy from '@lucide/svelte/icons/trophy';
import Users from '@lucide/svelte/icons/users';
import UsersRound from '@lucide/svelte/icons/users-round';
import { deLocalizeUrl } from '$lib/paraglide/runtime';
import type { Component } from 'svelte';

/**
 * One icon per section, shared by the nav and by every page heading.
 *
 * A heading that carries the same glyph as the nav entry that led to it is what
 * makes a page recognisable at a glance; keeping the two in one map is what
 * keeps them from drifting apart. `/entries` and `/login` have no nav entry of
 * their own - a single decklist is reached from a list or a tournament, and the
 * login page is shown before there is a nav at all - so they only ever resolve
 * through here.
 */
export const SECTION_ICONS: Record<string, Component> = {
	'/': LayoutDashboard,
	'/news': Newspaper,
	'/releases': Rocket,
	'/meta': ChartColumn,
	'/meta/trend': TrendingUp,
	'/meta/prepare': Crosshair,
	'/matchups': Swords,
	'/method': Sigma,
	'/weekly': CalendarDays,
	'/changes': Gavel,
	'/decklists': ScrollText,
	'/tournaments': Trophy,
	'/players': UsersRound,
	'/organizers': Store,
	'/where': MapPin,
	'/cards': Layers,
	'/lists': ClipboardList,
	'/lists/import': FileInput,
	'/wishlist': Heart,
	'/sign-ins': DoorOpen,
	'/entries': ScrollText,
	'/users': Users,
	'/roles': Shield,
	'/permissions': KeyRound,
	'/jobs': ListChecks,
	'/unresolved-cards': SearchX,
	'/card-aliases': Tags,
	'/format-changes': Gavel,
	'/event-levels': ListOrdered,
	'/plans': CreditCard,
	'/login': LogIn
};

/**
 * The destinations the bottom bar carries on a phone, as unlocalized paths.
 *
 * Declared here rather than inside BottomNav because the header's burger has to
 * know them too: on a phone these five are already one thumb away, and repeating
 * them inside the menu is what made it twenty rows tall - taller than the screen
 * on a small handset, where a panel that cannot fit has nowhere to go.
 *
 * Kept as raw paths, not `resolve()` calls, so this stays a plain module: the
 * two components resolve them where they use them.
 */
export const BOTTOM_NAV_PATHS = ['/', '/meta', '/matchups', '/decklists', '/tournaments'] as const;

/**
 * Matched on the end of the href rather than on equality: `resolve()` prepends
 * the app's base path, and hard-coding the empty base here would break the moment
 * the app is served from a subdirectory.
 *
 * De-localized first, because every href in the app now carries the reader's
 * language - `/it/meta`, not `/meta` - and these are the routes, which do not.
 *
 * The home page is the exception and has to be compared whole: every path ends
 * with `/`'s single character somewhere, and a suffix test would report all five
 * destinations as the home one - emptying the burger menu of the entries it is
 * there to carry.
 */
export const isBottomNavPath = (href: string): boolean => {
	const path = plainPath(href);
	return BOTTOM_NAV_PATHS.some((entry) =>
		entry === '/' ? path === '/' : path === entry || path.endsWith(entry)
	);
};

/**
 * An href as a route: without the locale prefix, and without the origin.
 *
 * `deLocalizeUrl` wants something it can parse as a URL, and an href is usually
 * a bare path - so it is resolved against a base that is thrown away again.
 */
function plainPath(href: string): string {
	try {
		return deLocalizeUrl(new URL(href, 'http://x')).pathname;
	} catch {
		return href;
	}
}

/**
 * Longest prefix wins, so a detail route (`/tournaments/12`) and a nested one
 * (`/meta/deck`) both keep their section's icon.
 *
 * Expects an unlocalized pathname - `deLocalizeUrl` first, the same
 * normalization the nav's own active check does.
 */
/**
 * Which of a set of destinations the reader is actually on: the longest one
 * that matches, and only that one.
 *
 * A plain prefix test lights up every ancestor - standing on `/meta/trend` it
 * marked both *Over time* and the *Standings* entry above it, which reads as
 * two current pages. The longest match is the one the page belongs to; the
 * shorter ones are its parents, and a parent is not where you are.
 *
 * Expects an unlocalized pathname - `deLocalizeUrl` first, the same
 * normalization the router's own reroute hook does.
 */
export function activeHref(pathname: string, hrefs: string[]): string | null {
	let best: string | null = null;
	let bestLength = 0;
	for (const href of hrefs) {
		// The href carries the locale and the pathname handed in does not, so the
		// two are compared as routes; the href itself is what comes back, because
		// that is what the caller marks.
		const route = plainPath(href);
		if (pathname !== route && !pathname.startsWith(`${route}/`)) continue;
		if (!best || route.length > bestLength) {
			best = href;
			bestLength = route.length;
		}
	}
	return best;
}

export function sectionIcon(pathname: string): Component | null {
	let best: string | null = null;
	for (const href of Object.keys(SECTION_ICONS)) {
		if (pathname !== href && !pathname.startsWith(`${href}/`)) continue;
		if (!best || href.length > best.length) best = href;
	}
	return best ? SECTION_ICONS[best] : null;
}
