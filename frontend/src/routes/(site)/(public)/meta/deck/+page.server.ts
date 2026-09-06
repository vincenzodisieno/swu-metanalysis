import { redirect } from '@sveltejs/kit';
import { archetypePath } from '$lib/archetype';
import { resolve } from '$lib/paths';
import type { PageServerLoad } from './$types';

/**
 * The card-performance page, folded into the archetype's own.
 *
 * It answered the same question from a different address - one that named the
 * archetype in a query string rather than in the path, so it could not be
 * indexed and read as a second opinion whenever the two disagreed. Everything
 * it showed is on the archetype page now, so this stays only to keep working
 * the links that have already been sent to people.
 */
export const load: PageServerLoad = ({ url }) => {
	const leader = url.searchParams.get('leader');
	const base = url.searchParams.get('base');

	if (!leader || !base) redirect(308, resolve('/meta'));

	const next = new URL(archetypePath(leader, base), url);
	// The scope travels with the reader; only the pair moves out of the query
	// string and into the path.
	for (const [key, value] of url.searchParams) {
		if (key !== 'leader' && key !== 'base') next.searchParams.set(key, value);
	}

	redirect(308, `${next.pathname}${next.search}`);
};
