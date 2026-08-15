import ChartColumn from '@lucide/svelte/icons/chart-column';
import CreditCard from '@lucide/svelte/icons/credit-card';
import KeyRound from '@lucide/svelte/icons/key-round';
import Layers from '@lucide/svelte/icons/layers';
import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
import ListChecks from '@lucide/svelte/icons/list-checks';
import LogIn from '@lucide/svelte/icons/log-in';
import Newspaper from '@lucide/svelte/icons/newspaper';
import ScrollText from '@lucide/svelte/icons/scroll-text';
import Search from '@lucide/svelte/icons/search';
import SearchX from '@lucide/svelte/icons/search-x';
import Shield from '@lucide/svelte/icons/shield';
import Swords from '@lucide/svelte/icons/swords';
import TrendingUp from '@lucide/svelte/icons/trending-up';
import Trophy from '@lucide/svelte/icons/trophy';
import Users from '@lucide/svelte/icons/users';
import UsersRound from '@lucide/svelte/icons/users-round';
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
	'/dashboard': LayoutDashboard,
	'/news': Newspaper,
	'/meta': ChartColumn,
	'/meta/trend': TrendingUp,
	'/meta/card': Search,
	'/matchups': Swords,
	'/decklists': ScrollText,
	'/tournaments': Trophy,
	'/players': UsersRound,
	'/cards': Layers,
	'/entries': ScrollText,
	'/users': Users,
	'/roles': Shield,
	'/permissions': KeyRound,
	'/jobs': ListChecks,
	'/unresolved-cards': SearchX,
	'/plans': CreditCard,
	'/login': LogIn
};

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
	for (const href of hrefs) {
		if (pathname !== href && !pathname.startsWith(`${href}/`)) continue;
		if (!best || href.length > best.length) best = href;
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
