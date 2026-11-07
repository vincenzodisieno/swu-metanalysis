import { error } from '@sveltejs/kit';
import { apiGet, optionsFrom } from '$lib/server/api';
import { m } from '$lib/paraglide/messages';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Shared = Registry['wishlists.wishlist.shared']['types']['response']['data'];

/**
 * A wishlist somebody shared. The cookie goes along, so a signed-in reader is
 * told which of these cards they have themselves.
 */
export const load: PageServerLoad = async (event) => {
	const shared = await apiGet<Shared>(
		`wishlists/shared/${encodeURIComponent(event.params.token)}`,
		optionsFrom(event)
	);
	if (!shared) error(404, 'Not found');
	return { shared, token: event.params.token, meta: { title: m.wishlist_shared_title() } };
};
