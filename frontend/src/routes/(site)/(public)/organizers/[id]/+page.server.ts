import { error } from '@sveltejs/kit';
import { apiGet, optionsFrom } from '$lib/server/api';
import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import { breadcrumbs } from '$lib/server/structured-data';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Organizer = Registry['organizers.organizers.show']['types']['response']['data'];
type Season = Registry['organizers.organizers.season']['types']['response']['data'];

/**
 * Who runs the events, as a page anybody can open.
 *
 * The page itself has always known how to draw both halves - what they run, and
 * the contact block for whoever is allowed to see it - but it lived behind the
 * session, so the public half was unreachable. The name and the season's standings
 * reach the document here: the rest is fetched by the page, and the contact address comes
 * from a route of its own that answers nobody without the permission.
 */
export const load: PageServerLoad = async (event) => {
	const organizer = await apiGet<Organizer>(`organizers/${event.params.id}`, optionsFrom(event));
	if (!organizer) error(404, 'Not found');

	const set = event.url.searchParams.get('season');
	const season = await apiGet<Season>(`organizers/${organizer.id}/season`, {
		...optionsFrom(event),
		query: set ? { set } : {}
	});

	return {
		organizer,
		season,
		jsonLd: [
			breadcrumbs(event.url.origin, [
				{ name: m.where_title(), path: '/where' },
				{ name: organizer.name, path: `/organizers/${organizer.id}` }
			])
		],
		meta: {
			title: m.seo_organizer_title({ organizer: organizer.name }),
			description: m.seo_organizer_description({ organizer: organizer.name }),
			image: resolve('/og/[kind]/[id]', { kind: 'organizer', id: String(organizer.id) })
		}
	};
};
