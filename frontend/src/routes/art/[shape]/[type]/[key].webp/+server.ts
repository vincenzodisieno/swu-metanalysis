import { error } from '@sveltejs/kit';
import { BY_FILE, isArtShape } from '$lib/art';
import { artwork } from '$lib/server/art';
import type { RequestHandler } from './$types';

/** What a file name uses, spaces and accents included: nothing that could leave the folder. */
const SAFE_KEY = /^(?!.*\.\.)[^/\\?#%]{1,160}$/;
const SAFE_TYPE = /^[a-z -]{1,24}$/;

/**
 * A file name is hashed by the publisher, so its picture never changes. A card name
 * can come to mean another printing the day a catalog mistake is corrected.
 */
const FOREVER = 'public, max-age=31536000, immutable';
const A_WEEK = 'public, max-age=604800, stale-while-revalidate=2592000';
const AN_HOUR = 'public, max-age=3600';

/** A card's picture, cut to the size it is shown at; see $lib/art. */
export const GET: RequestHandler = async ({ params }) => {
	const { shape, type, key } = params;
	if (!isArtShape(shape) || !SAFE_TYPE.test(type) || !SAFE_KEY.test(key)) error(404, 'Not found');

	const picture = await artwork(shape, type, key).catch(() => null);
	if (!picture) {
		// Cached too, briefly: a table of decks on an unprinted base asks for it often.
		return new Response(null, { status: 404, headers: { 'cache-control': AN_HOUR } });
	}

	return new Response(new Uint8Array(picture), {
		headers: {
			'content-type': 'image/webp',
			'cache-control': type.startsWith(BY_FILE) ? FOREVER : A_WEEK
		}
	});
};
