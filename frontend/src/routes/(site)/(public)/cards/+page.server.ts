import { m } from '$lib/paraglide/messages';
import { loadCatalog } from '$lib/server/catalog';
import type { PageServerLoad } from './$types';

/** The first page for this address, filters and all; see loadCatalog. */
export const load: PageServerLoad = async (event) => {
	const meta = { title: m.seo_cards_title(), description: m.seo_cards_description() };
	const { seed, sets } = await loadCatalog(event);

	return { seed, sets, meta };
};
