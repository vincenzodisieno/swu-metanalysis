import { redirect } from '@sveltejs/kit';
import { resolve } from '$lib/paths';
import type { PageServerLoad } from './$types';

/**
 * What used to be a page, and is now an address that still works.
 *
 * *Card usage* asked a reader to pick a card and then answered exactly what the
 * card's own page answers, filters included - two pages for one question, and
 * the one without an address per card was the wrong one to keep. The link is
 * out there though: in the dashboard, in the guide, in whatever anybody has
 * sent each other, so it lands where the answer moved to rather than on a 404.
 */
export const load: PageServerLoad = ({ url }) => {
	const cardId = Number(url.searchParams.get('cardId'));

	redirect(
		308,
		Number.isInteger(cardId) && cardId > 0
			? resolve('/(site)/(public)/cards/[id]', { id: String(cardId) })
			: resolve('/(site)/(public)/cards')
	);
};
