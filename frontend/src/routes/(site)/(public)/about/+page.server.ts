import { m } from '$lib/paraglide/messages';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	meta: { title: m.about_title(), description: m.about_seo_description() }
});
