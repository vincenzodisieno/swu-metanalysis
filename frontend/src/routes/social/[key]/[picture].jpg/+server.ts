import { error } from '@sveltejs/kit';
import { m } from '$lib/paraglide/messages';
import { apiGet, optionsFrom } from '$lib/server/api';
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

	const address = `${key}/${picture}`;
	const drawn = await inTurn(
		async () => pictures.get(address) ?? (await draw(event, key, Number(picture) - 1))
	);
	remember(address, drawn);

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

/**
 * One picture at a time: six drawn together took six hundred megabytes when it was tried,
 * and the container has five hundred for the whole site. In a queue the last picture of a
 * post waits a few seconds.
 */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
	const turn = queue.then(work);
	queue = turn.catch(() => undefined);
	return turn;
}

let queue: Promise<unknown> = Promise.resolve();

/** Whoever previews a post and Instagram right after ask for the same few pictures. */
const pictures = new Map<string, Buffer>();

function remember(address: string, picture: Buffer) {
	pictures.delete(address);
	pictures.set(address, picture);
	if (pictures.size > KEPT) pictures.delete(pictures.keys().next().value as string);
}

const KEPT = 30;
const KEY = /^[0-9a-f]{32}$/;
const NUMBER = /^[1-9]\d?$/;
