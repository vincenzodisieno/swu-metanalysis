import { redirect } from '@sveltejs/kit';
import { resolve } from '$lib/paths';
import type { LayoutServerLoad } from './$types';

/**
 * The one place that decides who may open an administrative page.
 *
 * A real SSR guard, so nothing here renders for a browser that has no business
 * seeing it - not even for the instant before a client-side check catches up.
 * The session itself is established by the root layout, which asks once for the
 * whole app; this only reads the answer.
 *
 * Which of these pages a given account may open is still decided per page by
 * the permission it names, and by the API refusing the call regardless. This
 * guard answers the coarser question - whether there is an account at all -
 * because that is the one that has an obvious remedy to offer.
 */
export const load: LayoutServerLoad = async ({ parent, url }) => {
	const { user } = await parent();

	// The address is carried along so signing in lands back here rather than on
	// the home page, which is the difference between a guard and a dead end.
	if (!user) {
		redirect(303, `${resolve('/login')}?redirect=${encodeURIComponent(url.pathname + url.search)}`);
	}

	return { user };
};
