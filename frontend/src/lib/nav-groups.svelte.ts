import { resolve } from '$lib/paths';
import { SECTION_ICONS } from '$lib/navigation';
import { authState } from '$lib/auth.svelte';
import { permissionsState } from '$lib/permissions.svelte';
import { PERMISSION_SLUGS } from '$shared/permissions';
import { m } from '$lib/paraglide/messages';
import type { Component } from 'svelte';

export type NavLink = { href: string; label: string; icon: Component };
export type NavGroup = { key: string; label: string; links: NavLink[] };

const link = (route: string, label: string): NavLink => ({
	href: resolve(route as '/'),
	label,
	icon: SECTION_ICONS[route]
});

const group = (key: string, label: string, links: (NavLink | false)[]): NavGroup => ({
	key,
	label,
	links: links.filter((entry) => entry !== false)
});

/**
 * The nav as the two things people come here to do, then what those are made from.
 *
 * Studying the format first, getting ready for an event second: every page that
 * computes something is under one of them, by the question it answers. The archive -
 * events, lists, players - is where the figures come from, and the last group is
 * what explains them. Every destination is written out: grouped behind menus, the
 * trend and the preparation page were buttons on another page, and nobody found them.
 */
export function navGroups(): NavGroup[] {
	const signedIn = authState.isAuthenticated;

	return [
		group('meta', m.nav_group_meta(), [
			link('/', m.nav_overview()),
			// A reader's own pages are left out rather than refused: an entry that
			// answers with a login form is an entry that lied.
			signedIn && link('/following', m.nav_following()),
			link('/meta', m.nav_meta_standings()),
			link('/matchups', m.nav_matchups()),
			link('/meta/trend', m.nav_trend()),
			link('/weekly', m.nav_weekly()),
			link('/explore', m.nav_explore())
		]),
		group('prepare', m.nav_group_prepare(), [
			link('/meta/prepare', m.nav_prepare()),
			link('/lists/import', m.nav_import_list()),
			link('/meta/compare', m.nav_compare()),
			link('/where', m.where_title()),
			signedIn && link('/lists', m.nav_my_lists())
		]),
		group('archive', m.nav_group_archive(), [
			link('/tournaments', m.nav_tournaments()),
			link('/decklists', m.nav_decklists()),
			link('/players', m.nav_players()),
			signedIn && link('/organizers', m.nav_organizers()),
			link('/cards', m.nav_catalog()),
			signedIn && link('/wishlist', m.nav_wishlist())
		]),
		group('about', m.nav_group_about(), [
			link('/changes', m.nav_changes()),
			link('/method', m.nav_method()),
			link('/missions', m.nav_missions()),
			link('/news', m.news_title()),
			link('/releases', m.releases_title()),
			link('/feedback', m.nav_feedback())
		]),
		{
			key: 'system',
			label: m.nav_system(),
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
					href: resolve('/usage'),
					label: m.nav_usage(),
					icon: SECTION_ICONS['/usage'],
					show: permissionsState.has(PERMISSION_SLUGS.USAGE_VIEW)
				},
				{
					href: resolve('/social'),
					label: m.nav_social(),
					icon: SECTION_ICONS['/social'],
					show: permissionsState.has(PERMISSION_SLUGS.SOCIAL_MANAGE)
				},
				{
					href: resolve('/unresolved-cards'),
					label: m.nav_unresolved(),
					icon: SECTION_ICONS['/unresolved-cards'],
					show: permissionsState.has(PERMISSION_SLUGS.CARDS_AUDIT)
				},
				{
					href: resolve('/card-aliases'),
					label: m.nav_card_aliases(),
					icon: SECTION_ICONS['/card-aliases'],
					show: permissionsState.has(PERMISSION_SLUGS.CARDS_AUDIT)
				},
				{
					href: resolve('/format-changes'),
					label: m.nav_format_changes(),
					icon: SECTION_ICONS['/format-changes'],
					show: permissionsState.has(PERMISSION_SLUGS.FORMAT_CHANGES_MANAGE)
				},
				{
					href: resolve('/event-levels'),
					label: m.nav_event_levels(),
					icon: SECTION_ICONS['/event-levels'],
					show: permissionsState.has(PERMISSION_SLUGS.EVENT_LEVELS_MANAGE)
				}
			].filter((link) => link.show !== false)
		}
	].filter((group) => group.links.length > 0);
}
