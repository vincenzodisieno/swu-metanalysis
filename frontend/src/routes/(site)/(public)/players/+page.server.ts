import { m } from '$lib/paraglide/messages';
import { apiGet, buildsDocument, optionsFrom } from '$lib/server/api';
import { LIST_PAGE_SIZE } from '$lib/ssr';
import { encodeListQuery, EMPTY_LIST_QUERY, LIST_QUERY_PARAM } from '$shared/list_query';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Player = Registry['players.players.index']['types']['response']['data'][number];

/** A career list, unscoped by default - the same reasoning as the player page. */
export const load: PageServerLoad = async (event) => {
	// Clicked from another section, the table draws now and fetches its own first
	// page - InfiniteTable does that whenever no seed reaches it. See buildsDocument.
	if (!buildsDocument(event)) {
		return {
			q: null,
			players: null,
			meta: { title: m.seo_players_title(), description: m.seo_players_description() }
		};
	}

	const q = event.url.searchParams.get(LIST_QUERY_PARAM) ?? encodeListQuery(EMPTY_LIST_QUERY);
	const players = await apiGet<Player[]>('players', {
		...optionsFrom(event),
		query: { q, page: '1', perPage: String(LIST_PAGE_SIZE) }
	});

	return {
		q,
		players,
		meta: { title: m.seo_players_title(), description: m.seo_players_description() }
	};
};
