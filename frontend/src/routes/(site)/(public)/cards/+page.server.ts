import { m } from '$lib/paraglide/messages';
import { apiGet, optionsFrom } from '$lib/server/api';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type CatalogCard = Registry['cards.cards.index']['types']['response']['data'][number];
type CatalogSet = Registry['cards.cards.sets']['types']['response']['data'][number];

/** The same page size the catalog asks for when it opens. */
const PER_PAGE = '60';

/**
 * The catalog opens on every set with no type filter, so what the server
 * fetches does not depend on the address: it is the first page, always. The
 * total is not carried over - the page reads it off its own first response, and
 * `metadata` is not part of what apiGet returns.
 */
export const load: PageServerLoad = async (event) => {
	const options = optionsFrom(event);
	const [cards, sets] = await Promise.all([
		apiGet<CatalogCard[]>('cards', { ...options, query: { page: '1', perPage: PER_PAGE } }),
		apiGet<CatalogSet[]>('cards/sets', options)
	]);

	return {
		cards,
		sets,
		meta: { title: m.seo_cards_title(), description: m.seo_cards_description() }
	};
};
