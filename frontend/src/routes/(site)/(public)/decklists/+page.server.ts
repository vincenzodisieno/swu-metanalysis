import { m } from '$lib/paraglide/messages';
import { apiGet, defaultQuery, optionsFrom } from '$lib/server/api';
import { LIST_PAGE_SIZE } from '$lib/ssr';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Entry = Registry['entries.entries.index']['types']['response']['data'][number];

export const load: PageServerLoad = async (event) => {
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
