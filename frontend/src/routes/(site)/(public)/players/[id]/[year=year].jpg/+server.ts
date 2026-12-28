import { error } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import { getLocale } from '$lib/paraglide/runtime';
import type { PlayerYear } from '$lib/player-year';
import { apiGet, optionsFrom } from '$lib/server/api';
import { keptPicture } from '$lib/server/kept-pictures';
import { yearPicture, yearPreview } from '$lib/server/player-year';
import type { RequestHandler } from './$types';

/**
 * A player's year as a picture, in the language of the address. `?wide` is the one chat
 * windows draw under a link.
 */
export const GET: RequestHandler = async (event) => {
	const { id, year } = event.params;
	const told = await apiGet<PlayerYear>(`players/${id}/years/${year}`, optionsFrom(event));
	if (!told) error(404, 'Not found');

	const draw = event.url.searchParams.has('wide') ? yearPreview : yearPicture;
	// The address on it is where whoever sees it finds their own.
	const site = { name: m.app_name(), address: `${event.url.host}/${year}` };
	// Named after what is on it: a tournament imported meanwhile makes another picture.
	const name = [draw.name, getLocale(), JSON.stringify(told)].join('|');
	const drawn = await keptPicture(name, () => draw(told, site));

	return new Response(new Uint8Array(drawn), {
		headers: {
			'content-type': 'image/jpeg',
			'cache-control': 'public, max-age=3600',
			'x-robots-tag': 'noindex'
		}
	});
};
