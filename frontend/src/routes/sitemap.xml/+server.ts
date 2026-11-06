import { apiGet, optionsFrom } from '$lib/server/api';
import { RESOURCE_PATHS, SEGMENT_SIZE, sitemapindex, xml } from '$lib/server/sitemap';
import type { SitemapResource } from '$lib/server/sitemap';
import type { RequestHandler } from './$types';

/**
 * The index: the static sections, then one segment per 50,000 rows of each
 * resource.
 *
 * The counts come from the API rather than being guessed, so a set that adds
 * twenty thousand decklists grows a segment on its own and nobody has to
 * remember to add one.
 */
export const GET: RequestHandler = async (event) => {
	const counts = await apiGet<Record<SitemapResource, number>>('sitemap', optionsFrom(event));

	const locations = [
		`${event.url.origin}/sitemap/static.xml`,
		// One file each, not a segment per thousand: see ARCHETYPE_PATH.
		`${event.url.origin}/sitemap/archetypes.xml`,
		`${event.url.origin}/sitemap/weeks.xml`,
		// The catalog's trait, keyword and artist pages; see CARD_FACETS.
		`${event.url.origin}/sitemap/card-facets.xml`
	];

	for (const resource of Object.keys(RESOURCE_PATHS) as SitemapResource[]) {
		const total = counts?.[resource] ?? 0;
		const segments = Math.max(Math.ceil(total / SEGMENT_SIZE), total > 0 ? 1 : 0);
		for (let page = 1; page <= segments; page++) {
			locations.push(`${event.url.origin}/sitemap/${resource}-${page}.xml`);
		}
	}

	return xml(sitemapindex(locations));
};
