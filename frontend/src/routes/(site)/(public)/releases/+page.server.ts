import { m } from '$lib/paraglide/messages';
import { apiGet, optionsFrom } from '$lib/server/api';
import type { Release } from '$lib/releases.svelte';
import type { PageServerLoad } from './$types';

/** Deep enough that the whole history of the app fits on one screenful of scroll. */
const PER_PAGE = '50';

export const load: PageServerLoad = async (event) => {
	const releases = await apiGet<Release[]>('releases', {
		...optionsFrom(event),
		query: { perPage: PER_PAGE }
	});

	return {
		releases,
		meta: { title: m.seo_releases_title(), description: m.seo_releases_description() }
	};
};
