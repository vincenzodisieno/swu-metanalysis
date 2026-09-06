import { error } from '@sveltejs/kit';
import { apiGet, optionsFrom } from '$lib/server/api';
import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import { breadcrumbs } from '$lib/server/structured-data';
import { deckLabel } from '$lib/utils';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Entry = Registry['entries.entries.show']['types']['response']['data'];

/**
 * One player's deck at one event, in the document.
 *
 * The many-URL surface of the site: there is one of these per entry, they are
 * what people link each other, and they are what a search for a deck name
 * should land on. Missing means missing - a 404 rather than an empty page, so a
 * crawler stops asking and a reader is told.
 */
export const load: PageServerLoad = async (event) => {
	const entry = await apiGet<Entry>(`entries/${event.params.id}`, optionsFrom(event));
	if (!entry) error(404, 'Not found');

	const title = m.seo_entry_title({
		deck: deckLabel(entry.leader, entry.base),
		player: entry.playerName
	});

	return {
		entry,
		jsonLd: [
			breadcrumbs(event.url.origin, [
				{ name: m.seo_decklists_title(), path: '/decklists' },
				{ name: title, path: `/entries/${entry.id}` }
			])
		],
		meta: {
			image: resolve('/og/[kind]/[id]', { kind: 'entry', id: String(entry.id) }),
			title,
			description: m.seo_entry_description({ event: entry.tournament.name })
		}
	};
};
