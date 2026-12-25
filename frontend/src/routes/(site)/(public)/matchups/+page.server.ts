import { m } from '$lib/paraglide/messages';
import { dataset } from '$lib/server/structured-data';
import { apiGet, buildsDocument, defaultQuery, optionsFrom } from '$lib/server/api';
import { MATRIX_LIMIT } from '$shared/meta';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Report = Registry['meta.meta.matchups']['types']['response']['data'];

export const load: PageServerLoad = async (event) => {
	const options = optionsFrom(event);
	const meta = { title: m.seo_matchups_title(), description: m.seo_matchups_description() };
	const jsonLd = [
		dataset(event.url.origin, '/matchups', m.seo_matchups_title(), m.seo_matchups_description())
	];

	// Clicked from another section, the page draws now and fetches for itself;
	// see buildsDocument. The matrix is the slowest answer on the site, so this
	// is the page where the wait was worst.
	if (!buildsDocument(event)) return { q: null, report: null, meta, jsonLd };

	const q = await defaultQuery(event.url, options);
	const report = await apiGet<Report>('meta/matchups', {
		...options,
		query: { q, limit: String(MATRIX_LIMIT) }
	});

	return { q, report, meta, jsonLd };
};
