import { error } from '@sveltejs/kit';
import { apiGet, optionsFrom } from '$lib/server/api';
import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import { breadcrumbs, sportsEvent } from '$lib/server/structured-data';
import { formatDate } from '$lib/utils';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Tournament = Registry['tournaments.tournaments.show']['types']['response']['data'];

export const load: PageServerLoad = async (event) => {
	const tournament = await apiGet<Tournament>(`tournaments/${event.params.id}`, optionsFrom(event));
	if (!tournament) error(404, 'Not found');

	/*
	 * An event has no name of its own: what identifies it is what kind it was and
	 * where it happened, which is also how people refer to it.
	 *
	 * The country is only added where the location does not already end in it -
	 * melee writes them as "Vault Games Brisbane Brisbane, Australia", and
	 * appending the country there produced it twice in one title.
	 */
	const place =
		tournament.location && tournament.country && !tournament.location.endsWith(tournament.country)
			? `${tournament.location}, ${tournament.country}`
			: (tournament.location ?? tournament.country ?? '');

	const title = m.seo_tournament_title({ type: tournament.type, place });

	return {
		tournament,
		jsonLd: [
			sportsEvent(event.url.origin, `/tournaments/${tournament.id}`, {
				name: title,
				date: tournament.date,
				place,
				players: tournament.players
			}),
			breadcrumbs(event.url.origin, [
				{ name: m.seo_tournaments_title(), path: '/tournaments' },
				{ name: title, path: `/tournaments/${tournament.id}` }
			])
		],
		meta: {
			image: resolve('/og/[kind]/[id]', { kind: 'tournament', id: String(tournament.id) }),
			title,
			description: m.seo_tournament_description({
				type: tournament.type,
				date: formatDate(tournament.date),
				place
			})
		}
	};
};
