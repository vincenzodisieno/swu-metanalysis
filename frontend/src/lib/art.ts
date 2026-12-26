import { cardKey, TURNED_PICTURE } from '$shared/cards';
import { isAspectArchetype } from '$shared/star_wars';
import type { CardType } from '$lib/cards.svelte';

/**
 * Where a card's picture lives, as an address that can be written without asking.
 *
 * The publisher serves every card as a 230 KB PNG under a hashed name, so drawing
 * one meant first downloading an index of three thousand names - and a page of
 * forty decks then cost nine megabytes, on a phone, at an event. The address here
 * carries the card's name instead: the server resolves it, cuts out the part worth
 * showing at that size and answers a few kilobytes of WebP. It is also what puts
 * the pictures in the document the server sends, instead of after it.
 */

/**
 * - `face`: a square around the character, for the thumbnails beside a name.
 * - `strip`: a wide band of the illustration, for the rows of a decklist.
 * - `scene`: the whole illustration without the card around it, for a header.
 * - `card`: the card as printed.
 */
export const ART_SHAPES = ['face', 'strip', 'scene', 'card'] as const;
export type ArtShape = (typeof ART_SHAPES)[number];

export const isArtShape = (value: string): value is ArtShape =>
	(ART_SHAPES as readonly string[]).includes(value);

/** What `type` says when the caller holds a name and does not know what it is. */
export const ANY_TYPE = 'any';

/**
 * What `type` starts with when `key` is the publisher's file name rather than a card's.
 * The card's type follows where the caller knows it - `file-event` - because an event
 * carries its illustration under the text and a unit above it.
 */
export const BY_FILE = 'file';

/**
 * Where the publisher keeps its pictures, and the mark that tells one place from the
 * other in our own addresses. The site moved in December 2026; the old place still answers
 * for whatever has not been imported again since.
 *
 * Most addresses of the old one carry two slashes after the host, and it is not a slip to
 * tidy up: the publisher answers 403 to the same name with one.
 */
const NEW_FOLDER = 'https://cdn.svc.asmodee.net/production-payload-swu/card_medias/';
const PUBLISHER_FOLDERS = [
	{ mark: '~~', folder: NEW_FOLDER, extension: `.webp${TURNED_PICTURE}` },
	{ mark: '~', folder: NEW_FOLDER, extension: '.webp' },
	{ mark: '-', folder: 'https://cdn.starwarsunlimited.com//', extension: '.png' },
	{ mark: '', folder: 'https://cdn.starwarsunlimited.com/', extension: '.png' }
];

/** The short name of one of the publisher's files, null for a picture from elsewhere. */
export function publisherKey(url: string): string | null {
	for (const { mark, folder, extension } of PUBLISHER_FOLDERS) {
		if (!url.startsWith(folder) || !url.endsWith(extension)) continue;
		const name = decodeURIComponent(url.slice(folder.length, -extension.length));
		return name.includes('/') ? null : mark + name;
	}
	return null;
}

/** The other way round: the address a short name stands for. */
export function publisherUrl(key: string): string {
	const { mark, folder, extension } = PUBLISHER_FOLDERS.find(({ mark }) => key.startsWith(mark))!;
	return folder + encodeURI(key.slice(mark.length)) + extension;
}

const artPath = (shape: ArtShape, type: string, key: string) => `/art/${shape}/${type}/${key}.webp`;

/** Null where the name is an aspect bucket ("Vigilance"), which no card depicts. */
export function artByName(name: string, shape: ArtShape, type?: CardType): string | null {
	if (type === 'Base' && isAspectArchetype(name)) return null;
	const key = cardKey(name).replaceAll(' ', '-');
	if (!key) return null;
	return artPath(shape, type?.toLowerCase() ?? ANY_TYPE, key);
}

/** The same cut for a printing whose picture the API already named. */
export function artByUrl(url: string, shape: ArtShape, type?: CardType): string {
	const key = publisherKey(url);
	if (key === null) return url;
	const by = type ? `${BY_FILE}-${type.toLowerCase()}` : BY_FILE;
	return artPath(shape, by, encodeURIComponent(key));
}

/** The whole card for an `<img>`: the publisher's own file, unless it lies on its side. */
export const cardPicture = (url: string): string =>
	url.endsWith(TURNED_PICTURE) ? artByUrl(url, 'card') : url;
