import { error } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import { apiGet, optionsFrom } from '$lib/server/api';
import { loadCatalog } from '$lib/server/catalog';
import { breadcrumbs } from '$lib/server/structured-data';
import { CARD_FACETS, type CardFacet } from '$shared/catalog';
import type { ListFilter } from '$shared/list_query';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Facets = Registry['cards.cards.facets']['types']['response']['data'];

const TITLES: Record<CardFacet, (args: { value: string }) => string> = {
	traits: m.catalog_facet_traits_title,
	keywords: m.catalog_facet_keywords_title,
	artists: m.catalog_facet_artists_title
};

const DESCRIPTIONS: Record<CardFacet, (args: { value: string; count: number }) => string> = {
	traits: m.catalog_facet_traits_description,
	keywords: m.catalog_facet_keywords_description,
	artists: m.catalog_facet_artists_description
};

/**
 * The catalog with one trait, keyword or artist already chosen, at an address
 * of its own: `/cards/traits/Mandalorian` is a page a search engine can hold
 * and a reader can send, where a filter in the panel is neither.
 *
 * A value the catalog does not hold is a 404 rather than an empty grid: an
 * address that answers for anything is an address for nothing.
 */
export const load: PageServerLoad = async (event) => {
	const facet = event.params.facet as CardFacet;
	const value = event.params.value;

	const facets = await apiGet<Facets>('cards/facets', optionsFrom(event));
	const entry = facets?.[facet].find((row) => row.value === value);
	if (!entry) error(404, 'Not found');

	const locked: ListFilter[] = [{ field: CARD_FACETS[facet], operator: 'in', value: [value] }];
	const { seed, sets } = await loadCatalog(event, locked);
	const title = TITLES[facet]({ value: entry.label });
	const path = `/cards/${facet}/${encodeURIComponent(value)}`;

	return {
		facet,
		value,
		label: entry.label,
		locked,
		seed,
		sets,
		jsonLd: [
			breadcrumbs(event.url.origin, [
				{ name: m.catalog_title(), path: '/cards' },
				{ name: title, path }
			])
		],
		meta: {
			title,
			description: DESCRIPTIONS[facet]({ value: entry.label, count: entry.count })
		}
	};
};
