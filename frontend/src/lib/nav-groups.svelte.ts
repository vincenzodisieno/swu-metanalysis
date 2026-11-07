import Settings from '@lucide/svelte/icons/settings';
import { resolve } from '$lib/paths';
import { SECTION_ICONS } from '$lib/navigation';
import { authState } from '$lib/auth.svelte';
import { permissionsState } from '$lib/permissions.svelte';
import { PERMISSION_SLUGS } from '$shared/permissions';
import { m } from '$lib/paraglide/messages';
import type { Component } from 'svelte';

export type NavLink = { href: string; label: string; icon: Component };
export type NavGroup = { key: string; label: string; icon: Component; links: NavLink[] };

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
export function navGroups(): NavGroup[] {
	return [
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
			key: 'changes',
			label: m.nav_changes(),
			icon: SECTION_ICONS['/changes'],
			links: [
				{ href: resolve('/changes'), label: m.nav_changes(), icon: SECTION_ICONS['/changes'] }
			]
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
				{ href: resolve('/where'), label: m.where_title(), icon: SECTION_ICONS['/where'] },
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
			links: [
				{ href: resolve('/cards'), label: m.nav_catalog(), icon: SECTION_ICONS['/cards'] },
				{
					href: resolve('/lists/import'),
					label: m.nav_import_list(),
					icon: SECTION_ICONS['/lists/import']
				},
				// A reader's own lists and wishes: hidden rather than refused, for
				// the reason given on the organizers entry.
				{
					href: resolve('/lists'),
					label: m.nav_my_lists(),
					icon: SECTION_ICONS['/lists'],
					show: authState.isAuthenticated
				},
				{
					href: resolve('/wishlist'),
					label: m.nav_wishlist(),
					icon: SECTION_ICONS['/wishlist'],
					show: authState.isAuthenticated
				}
			].filter((link) => !('show' in link) || link.show)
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
				},
				{
					href: resolve('/plans'),
					label: m.plans_title(),
					icon: SECTION_ICONS['/plans'],
					show: permissionsState.has(PERMISSION_SLUGS.ROLES_MANAGE)
				}
			].filter((link) => link.show !== false)
		}
	].filter((group) => group.links.length > 0);
}
