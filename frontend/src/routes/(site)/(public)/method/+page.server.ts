import { m } from '$lib/paraglide/messages';
import { breadcrumbs } from '$lib/server/structured-data';
import type { PageServerLoad } from './$types';

/**
 * Prose, so there is nothing to fetch - but it still declares its own title and
 * breadcrumb, because this is the page every figure on the site points at and
 * the one a sceptical reader arrives on from a search.
 */
export const load: PageServerLoad = (event) => ({
	meta: { title: m.seo_method_title(), description: m.seo_method_description() },
	jsonLd: [breadcrumbs(event.url.origin, [{ name: m.method_title(), path: '/method' }])]
});
