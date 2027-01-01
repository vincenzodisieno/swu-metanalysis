import { error, redirect } from '@sveltejs/kit';
import { apiGet, optionsFrom } from '$lib/server/api';
import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import { breadcrumbs } from '$lib/server/structured-data';
import { encodeListQuery, EMPTY_LIST_QUERY, LIST_QUERY_PARAM } from '$shared/list_query';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Player = Registry['players.players.show']['types']['response']['data'];

/**
 * A career page, unscoped by default.
 *
 * Unlike the data tables, this page does not start inside the stored set and
 * format - narrowing here would hide most of what somebody opens a player for.
 * So the server answers the empty query unless the address carries one, which
 * is exactly what the filter bar seeds itself with.
 */
export const load: PageServerLoad = async (event) => {
	const q = event.url.searchParams.get(LIST_QUERY_PARAM) ?? encodeListQuery(EMPTY_LIST_QUERY);
	const player = await apiGet<Player>(`players/${event.params.id}`, {
		...optionsFrom(event),
		query: { q }
	});
	if (!player) error(404, 'Not found');
	// They changed name since this address was shared, and the API answers with who they are now.
	// Not for ever: a browser keeps a permanent redirect, and two players can be split again.
	if (player.id !== Number(event.params.id)) {
		const id = String(player.id);
		redirect(307, resolve('/(site)/(public)/players/[id]', { id }) + event.url.search);
	}

	return {
		q,
		player,
		jsonLd: [
			breadcrumbs(event.url.origin, [
				{ name: m.seo_players_title(), path: '/players' },
				{ name: player.name, path: `/players/${event.params.id}` }
			])
		],
		meta: {
			image: resolve('/og/[kind]/[id]', { kind: 'player', id: event.params.id }),
			title: m.seo_player_title({ name: player.name }),
			description: m.seo_player_description({ name: player.name })
		}
	};
};
