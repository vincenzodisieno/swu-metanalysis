import { defaultQuery, optionsFrom } from '$lib/server/api';
import type { PageServerLoad } from './$types';

/** The scope a saved list is read in; the list itself loads in the page. */
export const load: PageServerLoad = async (event) => ({
	id: event.params.id,
	q: await defaultQuery(event.url, optionsFrom(event))
});
