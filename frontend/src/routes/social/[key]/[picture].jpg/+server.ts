import { error } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import { apiGet, optionsFrom } from '$lib/server/api';
import { keptPicture } from '$lib/server/kept-pictures';
import { renderSlide } from '$lib/server/social/render';
import type { SocialSlide } from '$shared/social';
import type { RequestHandler } from './$types';

/**
 * One picture of an Instagram post, open because Instagram comes and fetches it. The key
 * is random, so a post that is not out yet is seen only by whoever was given its address.
 */
export const GET: RequestHandler = async (event) => {
	const { key, picture } = event.params;
	if (!KEY.test(key) || !NUMBER.test(picture)) error(404, 'Not found');

	// Kept: whoever previews a post and Instagram right after ask for the same few pictures.
	const drawn = await keptPicture(`${key}/${picture}`, () => draw(event, key, Number(picture) - 1));

	return new Response(new Uint8Array(drawn), {
		headers: {
			'content-type': 'image/jpeg',
			// A post written again gets another key, so what is behind this one never changes.
			'cache-control': 'public, max-age=31536000, immutable',
			'x-robots-tag': 'noindex'
		}
	});
};

async function draw(event: Parameters<RequestHandler>[0], key: string, index: number) {
	const slides = await apiGet<SocialSlide[]>(`social/slides/${key}`, optionsFrom(event));
	const slide = slides?.[index];
	if (!slide) error(404, 'Not found');
	return renderSlide(slide, { name: m.app_name({}, { locale: 'en' }), address: event.url.host });
}

const KEY = /^[0-9a-f]{32}$/;
const NUMBER = /^[1-9]\d?$/;
