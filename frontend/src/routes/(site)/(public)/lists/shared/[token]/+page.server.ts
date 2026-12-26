import { error } from '@sveltejs/kit';
import { apiGet, defaultQuery, optionsFrom } from '$lib/server/api';
import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import { encodeList } from '$shared/list_code';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Shared = Registry['decks.decks.shared']['types']['response']['data'];

/**
 * A list somebody shared. Not indexed: the link is meant for whoever it was
 * sent to, and a search result would keep pointing at it after it was taken
 * back.
 */
export const load: PageServerLoad = async (event) => {
	const options = optionsFrom(event);
	const q = await defaultQuery(event.url, options);
	const shared = await apiGet<Shared>(`decks/shared/${encodeURIComponent(event.params.token)}`, {
		...options,
		query: { q }
	});
	if (!shared) error(404, 'Not found');

	return {
		shared,
		meta: {
			title: m.shared_list_title({ name: shared.name }),
			description: m.seo_shared_check_description(),
			// Named after the cards and not after the token, which is a key.
			image: resolve('/og/[kind]/[id]', {
				kind: 'list',
				id: encodeList(shared.analysis.swudb)
			})
		}
	};
};
