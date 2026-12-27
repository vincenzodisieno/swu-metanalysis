import { m } from '$lib/paraglide/messages';
import { breadcrumbs } from '$lib/server/structured-data';
import type { PageServerLoad } from './$types';

/** What has been done is known to the browser alone, so there is nothing to fetch. */
export const load: PageServerLoad = (event) => ({
	meta: { title: m.seo_missions_title(), description: m.seo_missions_description() },
	jsonLd: [breadcrumbs(event.url.origin, [{ name: m.missions_title(), path: '/missions' }])]
});
