import { m } from '$lib/paraglide/messages';
import { dataset } from '$lib/server/structured-data';
import { apiGet, defaultQuery, optionsFrom } from '$lib/server/api';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Report = Registry['meta.meta.matchups']['types']['response']['data'];

export const load: PageServerLoad = async (event) => {
	const options = optionsFrom(event);
	const q = await defaultQuery(event.url, options);
	const report = await apiGet<Report>('meta/matchups', { ...options, query: { q } });

	return {
		q,
		report,
		meta: { title: m.seo_matchups_title(), description: m.seo_matchups_description() },
		jsonLd: [
			dataset(event.url.origin, '/matchups', m.seo_matchups_title(), m.seo_matchups_description())
		]
	};
};
