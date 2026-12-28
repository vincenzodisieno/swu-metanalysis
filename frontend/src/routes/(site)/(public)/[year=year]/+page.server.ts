import { error } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import { apiGet, optionsFrom } from '$lib/server/api';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Overview = Registry['players.players.overview']['types']['response']['data'];

export const load: PageServerLoad = async (event) => {
	const { year } = event.params;
	const overview = await apiGet<Overview>(`players/years/${year}`, optionsFrom(event));
	if (!overview) error(404, 'Not found');

	return {
		overview,
		meta: {
			image: resolve('/og/[kind]/[id]', { kind: 'year', id: year }),
			title: m.year_landing_title({ year }),
			description: m.year_landing_seo({ year })
		}
	};
};
