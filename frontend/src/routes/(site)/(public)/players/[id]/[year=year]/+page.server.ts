import { error } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import type { PlayerYear } from '$lib/player-year';
import { apiGet, optionsFrom } from '$lib/server/api';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Player = Registry['players.players.show']['types']['response']['data'];

export const load: PageServerLoad = async (event) => {
	const { id, year } = event.params;
	const told = await apiGet<PlayerYear>(`players/${id}/years/${year}`, optionsFrom(event));
	const name = told?.player.name ?? (await nameOf(event));
	const picture = resolve('/(site)/(public)/players/[id]/[year=year].jpg', { id, year });

	return {
		year: Number(year),
		name,
		told,
		picture,
		meta: {
			image: told ? `${picture}?wide` : undefined,
			title: m.year_title({ year, name }),
			description: m.year_seo_description({ year, name })
		}
	};
};

/** Somebody who sat that year out still gets a page that says so. */
async function nameOf(event: Parameters<PageServerLoad>[0]): Promise<string> {
	const player = await apiGet<Player>(`players/${event.params.id}`, optionsFrom(event));
	if (!player) error(404, 'Not found');
	return player.name;
}
