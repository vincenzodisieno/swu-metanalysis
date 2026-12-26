import sharp from 'sharp';
import { TURNED_PICTURE } from '$shared/cards';
import type { ListedCard, SocialDeck } from '$shared/social';
import { BY_FILE, publisherKey } from '$lib/art';
import { artwork } from '$lib/server/art';
import { FACES } from './faces';

/** The leader's illustration cut to a shape, around their face. */
export async function leaderPicture(
	deck: SocialDeck,
	width: number,
	height: number
): Promise<string | null> {
	const scene = deck.art && (await sceneOf(deck.art));
	if (!scene) return null;
	const size = { width: Math.round(width), height: Math.round(height) };
	const face = FACES[deck.leader ?? ''];
	const cut = face
		? sharp(scene)
				.extract(await windowAround(face, scene, width / height))
				.resize(size)
		: sharp(scene).resize({ ...size, fit: 'cover', position: sharp.strategy.attention });
	return embedded(await cut.jpeg({ quality: 90 }).toBuffer());
}

/** The largest window of that shape with the face in the middle, a little above halfway. */
async function windowAround([x, y]: [number, number], scene: Buffer, ratio: number) {
	const { width = 0, height = 0 } = await sharp(scene).metadata();
	const across = Math.min(width, height * ratio);
	const down = across / ratio;
	const within = (start: number, room: number) => Math.round(Math.min(Math.max(start, 0), room));
	return {
		left: within((x / 100) * width - across / 2, width - across),
		top: within((y / 100) * height - down * FACE_HEIGHT, height - down),
		width: Math.floor(across),
		height: Math.floor(down)
	};
}

/** The whole card. */
export async function cardPicture(url: string, width: number): Promise<string | null> {
	const card = await original(url);
	return card && embedded(await sharp(card).resize(width).png().toBuffer());
}

/** The band of illustration the site shows beside a card's name. */
export async function cardStrip({ art }: ListedCard): Promise<string | null> {
	const key = art && publisherKey(art);
	if (!key) return null;
	const strip = await artwork('strip', BY_FILE, key).catch(() => null);
	return strip && embedded(await sharp(strip).jpeg({ quality: 88 }).toBuffer());
}

/** The same few leaders are on every picture of a post, so their illustrations are kept. */
function sceneOf(url: string): Promise<Buffer | null> {
	const known = scenes.get(url);
	if (known) return known;

	const scene = original(url).then((card) => card && illustrationOf(card));
	scenes.set(url, scene);
	if (scenes.size > SCENES_KEPT) scenes.delete(scenes.keys().next().value as string);
	// Not remembered when it fails: the publisher may answer the next time.
	scene.then((found) => found ?? scenes.delete(url));
	return scene;
}

const scenes = new Map<string, Promise<Buffer | null>>();

async function illustrationOf(card: Buffer): Promise<Buffer> {
	const { width = 0, height = 0 } = await sharp(card).metadata();
	const share = width > height ? FRONT_ILLUSTRATION : BACK_ILLUSTRATION;
	return sharp(card)
		.extract({
			left: Math.round(share.left * width),
			top: Math.round(share.top * height),
			width: Math.round(share.width * width),
			height: Math.round(share.height * height)
		})
		.png()
		.toBuffer();
}

/**
 * The catalog keeps the address of a 400 pixel copy; the picture it was made from sits
 * beside it, almost twice as large. The publisher answers 200 for a file it does not have,
 * so what tells is whether a picture came back.
 */
async function original(url: string): Promise<Buffer | null> {
	const copy = url.replace(TURNED_PICTURE, '');
	const largest = copy.replace(/-\d+x\d+\.webp$/, '.png');
	const found = (await download(largest)) ?? (await download(copy));
	if (!found) return null;
	return url.endsWith(TURNED_PICTURE) ? sharp(found).rotate(90).toBuffer() : found;
}

async function download(url: string): Promise<Buffer | null> {
	try {
		const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
		const body = Buffer.from(await response.arrayBuffer());
		await sharp(body).metadata();
		return body;
	} catch {
		return null;
	}
}

const embedded = (image: Buffer) => {
	const type = image[0] === 0xff ? 'jpeg' : 'png';
	return `data:image/${type};base64,${image.toString('base64')}`;
};

const DOWNLOAD_TIMEOUT_MS = 15_000;
const SCENES_KEPT = 40;

/** A deployed leader's art, between its name and its text; the frame's right side carries the numbers. */
const BACK_ILLUSTRATION = { left: 0, top: 0.155, width: 0.83, height: 0.445 };
/** The few leaders who are never deployed have no such side: their art is right of the text. */
const FRONT_ILLUSTRATION = { left: 0.44, top: 0.175, width: 0.43, height: 0.56 };
const FACE_HEIGHT = 0.42;
