import { m } from '$lib/paraglide/messages';
import { resolve } from '$lib/paths';
import { decodeList } from '$shared/list_code';
import type { PageServerLoad } from './$types';

/** Opened by a link somebody sent, the page carries their list in its address. */
export const load: PageServerLoad = ({ url }) => {
	const code = url.searchParams.get('list') ?? '';
	const shared = decodeList(code);

	return {
		shared,
		meta: shared
			? {
					title: m.seo_shared_check_title(),
					description: m.seo_shared_check_description(),
					image: resolve('/og/[kind]/[id]', { kind: 'list', id: code })
				}
			: { title: m.seo_import_title(), description: m.seo_import_description() }
	};
};
