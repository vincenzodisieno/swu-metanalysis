import { m } from '$lib/paraglide/messages';
import { dataset } from '$lib/server/structured-data';
import { apiGet, buildsDocument, defaultQuery, optionsFrom } from '$lib/server/api';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];

/**
 * The standings, in the document.
 *
 * This is the page the site is for, and until now a crawler and a shared link
 * both got an empty table with a spinner in it. The client still owns every
 * filter the reader touches; the server only answers the question the address
 * already asks.
 */
export const load: PageServerLoad = async (event) => {
	const options = optionsFrom(event);
	const meta = { title: m.seo_meta_title(), description: m.seo_meta_description() };
	const jsonLd = [dataset(event.url.origin, '/meta', m.seo_meta_title(), m.seo_meta_description())];

	// Clicked from another section, the page draws now and fetches for itself;
	// see buildsDocument.
	if (!buildsDocument(event)) return { q: null, decks: null, meta, jsonLd };

	const q = await defaultQuery(event.url, options);
	const decks = await apiGet<DeckScore[]>('meta/deck-scores', { ...options, query: { q } });

	return {
		q,
		decks,
		meta,
		jsonLd
	};
};
