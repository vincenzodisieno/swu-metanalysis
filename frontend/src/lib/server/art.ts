import sharp from 'sharp';
import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { TURNED_PICTURE } from '$shared/cards';
import { ANY_TYPE, BY_FILE, publisherUrl, type ArtShape } from '$lib/art';
import type { LeaderColours } from '$lib/leader-colours';
import type { Aspect } from '$shared/star_wars';

/** The cut of a card's picture, or null where no card answers to that name. */
export async function artwork(shape: ArtShape, type: string, key: string): Promise<Buffer | null> {
	const cacheKey = `${shape}/${type}/${key}`;
	const known = cuts.get(cacheKey);
	if (known) return refreshed(cacheKey, known);

	const running = inFlight.get(cacheKey);
	if (running) return running;

	const work = drawArtwork(shape, type, key).finally(() => inFlight.delete(cacheKey));
	inFlight.set(cacheKey, work);
	const cut = await work;
	if (cut) remember(cacheKey, cut);
	return cut;
}

async function drawArtwork(shape: ArtShape, type: string, key: string): Promise<Buffer | null> {
	const index = await loadIndex();
	const printing = type.startsWith(BY_FILE)
		? printingInFile(index, key, type.slice(BY_FILE.length + 1))
		: printingNamed(index, key, type);
	if (!printing) return null;

	const response = await fetch(printing.url, { signal: AbortSignal.timeout(PUBLISHER_TIMEOUT_MS) });
	if (!response.ok) return null;

	const stored = Buffer.from(await response.arrayBuffer());
	const isTurned = printing.url.endsWith(TURNED_PICTURE);
	const upright = isTurned ? await sharp(stored).rotate(90).toBuffer() : stored;
	return cutOut(upright, shape, printing.layout);
}

type Printing = { url: string; layout: Layout | null };

/** Which printing's picture stands for a name; the API's own index decides. */
function printingNamed(index: ArtIndex, key: string, type: string): Printing | null {
	const printings = index.byKey.get(key.replaceAll('-', ' ')) ?? [];
	const wanted =
		type === ANY_TYPE ? printings[0] : printings.find((entry) => entry.t.toLowerCase() === type);
	return wanted ? { url: wanted.f, layout: layoutOf(wanted.t) } : null;
}

/** A file the index does not list - a translation, an alternate art - says its frame itself. */
function printingInFile(index: ArtIndex, file: string, statedType: string): Printing {
	const url = publisherUrl(file);
	const type = statedType || index.typeByUrl.get(url);
	return { url, layout: type ? layoutOf(type) : null };
}

function layoutOf(type: string): Layout {
	const known = type.toLowerCase();
	if (known === 'leader' || known === 'base' || known === 'event') return known;
	return 'unit';
}

async function cutOut(picture: Buffer, shape: ArtShape, layout: Layout | null): Promise<Buffer> {
	const image = sharp(picture);
	if (shape === 'card') return image.webp({ quality: 82 }).toBuffer();

	const { width = 0, height = 0 } = await image.metadata();
	const frame = layout ?? (width > height ? 'leader' : 'unit');
	return image
		.extract(boxFor(shape, width, height, frame))
		.webp({ quality: 80 })
		.toBuffer();
}

type Box = { left: number; top: number; width: number; height: number };

/** The illustration's place on the card, then the part of it this shape wants. */
function boxFor(shape: ArtShape, width: number, height: number, layout: Layout): Box {
	const art = ILLUSTRATION[layout];
	const left = art.left * width;
	const top = art.top * height;
	const artWidth = (art.right - art.left) * width;
	const artHeight = (art.bottom - art.top) * height;

	if (shape === 'scene') return rounded(left, top, artWidth, artHeight);

	if (shape === 'strip') {
		const stripHeight = Math.min(artHeight, artWidth / STRIP_RATIO);
		return rounded(left, top + (artHeight - stripHeight) * STRIP_FOCUS, artWidth, stripHeight);
	}

	// Heads sit near the top of an illustration, so the square is taken from there.
	const side = Math.min(artWidth, artHeight);
	return rounded(left + (artWidth - side) / 2, top + (artHeight - side) * FACE_FOCUS, side, side);
}

const rounded = (left: number, top: number, width: number, height: number): Box => ({
	left: Math.round(left),
	top: Math.round(top),
	width: Math.round(width),
	height: Math.round(height)
});

type Layout = 'leader' | 'base' | 'unit' | 'event';

/** Every leader's colours, by card key. Empty while the API is down: a page never waits on it. */
export async function leaderColours(): Promise<LeaderColours> {
	try {
		return (await loadIndex()).leaderColours;
	} catch {
		return {};
	}
}

type IndexEntry = { k: string; f: string; b: string | null; t: string; c?: Aspect[] };
type ArtIndex = {
	byKey: Map<string, IndexEntry[]>;
	typeByUrl: Map<string, string>;
	leaderColours: LeaderColours;
};

let index: ArtIndex | null = null;
let indexLoadedAt = 0;
let loading: Promise<ArtIndex> | null = null;

/**
 * Held by this process and asked for again every so often: a card imported this
 * morning has to be drawn this morning, without a request per picture. Every page
 * reads it too, so whoever comes when it is old gets the old one and does not wait.
 */
async function loadIndex(): Promise<ArtIndex> {
	const isRecent = Date.now() - indexLoadedAt < INDEX_LIFE_MS;
	if (index && isRecent) return index;

	loading ??= renewIndex().finally(() => (loading = null));
	if (!index) return loading;

	// The old index still answers for every card it has; the next request retries.
	loading.catch(() => undefined);
	return index;
}

async function renewIndex(): Promise<ArtIndex> {
	index = await fetchIndex();
	indexLoadedAt = Date.now();
	return index;
}

async function fetchIndex(): Promise<ArtIndex> {
	const base = env.INTERNAL_API_URL || publicEnv.PUBLIC_API_URL;
	const response = await fetch(`${base}/api/v1/cards/art`, {
		signal: AbortSignal.timeout(INDEX_TIMEOUT_MS)
	});
	if (!response.ok) throw new Error(`cards/art answered ${response.status}`);

	const { data } = (await response.json()) as { data: IndexEntry[] };
	const byKey = new Map<string, IndexEntry[]>();
	const typeByUrl = new Map<string, string>();
	const leaderColours: LeaderColours = {};
	for (const entry of data) {
		const printings = byKey.get(entry.k) ?? [];
		printings.push(entry);
		byKey.set(entry.k, printings);
		typeByUrl.set(entry.f, entry.t);
		if (entry.c) leaderColours[entry.k] = entry.c;
	}
	return { byKey, typeByUrl, leaderColours };
}

const cuts = new Map<string, Buffer>();
const inFlight = new Map<string, Promise<Buffer | null>>();
let cutsBytes = 0;

/** Read again means used again: back to the end of the queue the oldest leave from. */
function refreshed(key: string, cut: Buffer): Buffer {
	cuts.delete(key);
	cuts.set(key, cut);
	return cut;
}

function remember(key: string, cut: Buffer) {
	cuts.set(key, cut);
	cutsBytes += cut.length;
	for (const [oldest, old] of cuts) {
		if (cutsBytes <= CACHE_BYTES) return;
		cuts.delete(oldest);
		cutsBytes -= old.length;
	}
}

const PUBLISHER_TIMEOUT_MS = 10_000;
const INDEX_LIFE_MS = 10 * 60 * 1000;
const INDEX_TIMEOUT_MS = 5_000;
const CACHE_BYTES = 48 * 1024 * 1024;

const STRIP_RATIO = 3;
const STRIP_FOCUS = 0.22;
const FACE_FOCUS = 0.08;

/** The illustration's edges, as shares of the card. */
const ILLUSTRATION: Record<Layout, { left: number; top: number; right: number; bottom: number }> = {
	leader: { left: 0.08, top: 0.11, right: 0.43, bottom: 0.79 },
	base: { left: 0.07, top: 0.2, right: 0.93, bottom: 0.79 },
	unit: { left: 0.11, top: 0.15, right: 0.89, bottom: 0.625 },
	event: { left: 0.11, top: 0.54, right: 0.89, bottom: 0.91 }
};
