import { defaultQuery, optionsFrom } from '$lib/server/api';
import { m } from '$lib/paraglide/messages';
import type { PageServerLoad } from './$types';

/**
 * The page reads a pasted list against the same scope the meta opens on - the
 * latest expansion, Premier - unless the address carries another one.
 */
export const load: PageServerLoad = async (event) => ({
	q: await defaultQuery(event.url, optionsFrom(event)),
	meta: { title: m.seo_import_title(), description: m.seo_import_description() }
});
