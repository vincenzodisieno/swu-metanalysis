import { m } from '$lib/paraglide/messages';
import { apiGet, optionsFrom } from '$lib/server/api';
import type { Registry } from '$api-registry/schema';
import type { PageServerLoad } from './$types';

type Item = Registry['feedback.feedback.index']['types']['response']['data'][number];

export const load: PageServerLoad = async (event) => ({
	items: await apiGet<Item[]>('feedback', optionsFrom(event)),
	meta: { title: m.seo_feedback_title(), description: m.seo_feedback_description() }
});
