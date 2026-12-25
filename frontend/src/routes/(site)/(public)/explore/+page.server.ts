import { m } from '$lib/paraglide/messages';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	meta: { title: m.seo_explore_title(), description: m.seo_explore_description() }
});
