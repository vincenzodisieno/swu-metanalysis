import { m } from '$lib/paraglide/messages';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	meta: { title: m.privacy_title(), description: m.privacy_seo_description() }
});
