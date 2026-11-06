import { apiGet, apiPage, buildsDocument, optionsFrom } from '$lib/server/api';
import { readCatalogUrl } from '$lib/catalog-url';
import { encodeListQuery, type ListFilter } from '$shared/list_query';
import type { Registry } from '$api-registry/schema';
import type { RequestEvent } from '@sveltejs/kit';

type CatalogCard = Registry['cards.cards.index']['types']['response']['data'][number];
type CatalogSet = Registry['cards.cards.sets']['types']['response']['data'][number];

/** The same page size the catalog asks for as it scrolls. */
const PER_PAGE = '60';

/**
 * The catalog's first page for exactly this address: the tab, the search, the
 * reader's view of their collection, the filters, and whatever a facet page
 * fixes on top.
 *
 * Read off the URL rather than fixed, because the address now carries the
 * view - a link to "Mandalorian units under 3" has to arrive drawn, not drawn
 * as the whole catalog and then replaced. The cookie travels with it, so
 * "mine" is the reader's own.
 */
export async function loadCatalog(
	event: RequestEvent,
	locked: ListFilter[] = []
): Promise<{
	seed: { data: CatalogCard[]; total: number } | null;
	sets: CatalogSet[] | null;
}> {
	// Clicked from another section, the catalog draws now and asks for its own
	// first page; see buildsDocument.
	if (!buildsDocument(event)) return { seed: null, sets: null };

	const options = optionsFrom(event);
	const state = readCatalogUrl(event.url);
	const fixed = locked.map((filter) => filter.field);
	const q = encodeListQuery({
		filters: [...state.query.filters.filter((filter) => !fixed.includes(filter.field)), ...locked],
		sort: state.query.sort
	});

	const [seed, sets] = await Promise.all([
		apiPage<CatalogCard>('cards', {
			...options,
			query: {
				page: '1',
				perPage: PER_PAGE,
				set: state.set || undefined,
				search: state.search || undefined,
				collection: state.view || undefined,
				q
			}
		}),
		apiGet<CatalogSet[]>('cards/sets', options)
	]);

	return { seed, sets };
}
