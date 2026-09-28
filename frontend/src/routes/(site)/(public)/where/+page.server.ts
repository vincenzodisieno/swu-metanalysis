import { m } from '$lib/paraglide/messages';
import { apiGet, buildsDocument, optionsFrom } from '$lib/server/api';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Places = Registry['tournaments.tournaments.places']['types']['response']['data'];

/**
 * Where the game is played.
 *
 * The country comes from the address rather than from the stored scope: this
 * page answers "is there anything near me", and that question is the whole of
 * the address - so `/where?country=Italy` is a link somebody can send to
 * somebody else and have it mean the same thing.
 */
export const load: PageServerLoad = async (event) => {
	const country = event.url.searchParams.get('country') ?? '';
	const meta = { title: m.seo_where_title(), description: m.seo_where_description() };

	if (!buildsDocument(event)) return { places: null, country, meta };

	const places = await apiGet<Places>('tournaments/places', {
		...optionsFrom(event),
		query: country === '' ? {} : { country }
	});

	return { places, country, meta };
};
