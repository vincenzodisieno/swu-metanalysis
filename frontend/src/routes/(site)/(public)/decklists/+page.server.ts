import { m } from '$lib/paraglide/messages';
import { apiGet, buildsDocument, defaultQuery, optionsFrom } from '$lib/server/api';
import { LIST_PAGE_SIZE } from '$lib/ssr';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Entry = Registry['entries.entries.index']['types']['response']['data'][number];

export const load: PageServerLoad = async (event) => {
	// Clicked from another section, the table draws now and fetches its own first
	// page - InfiniteTable does that whenever no seed reaches it. See buildsDocument.
	if (!buildsDocument(event)) {
		return {
			q: null,
			entries: null,
			meta: { title: m.seo_decklists_title(), description: m.seo_decklists_description() }
		};
	}

	const options = optionsFrom(event);
	const q = await defaultQuery(event.url, options);
	const entries = await apiGet<Entry[]>('entries', {
		...options,
		query: { q, page: '1', perPage: String(LIST_PAGE_SIZE) }
	});

	return {
		q,
		entries,
		meta: { title: m.seo_decklists_title(), description: m.seo_decklists_description() }
	};
};
