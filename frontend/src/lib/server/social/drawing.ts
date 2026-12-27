import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { SOCIAL_HEIGHT, SOCIAL_WIDTH, STORY_HEIGHT, type Figure } from '$shared/social';
import emblemFile from '$lib/assets/emblem.svg?raw';
import flatLogoFile from '$lib/assets/logo-flat.svg?raw';

/** What satori lays out: the objects React would have made, written by hand. */
export type Drawing = { type: string; props: Record<string, unknown> };
type Child = Drawing | string | null;

/** Who signs a picture: whoever sees it shared knows where it comes from. */
export type Site = { name: string; address: string };
type Style = Record<string, string | number>;

export const box = (style: Style, ...children: Child[]): Drawing => ({
	type: 'div',
	// A text cut with dots has to be the child itself, not a list of one.
	props: {
		style: { display: 'flex', ...style },
		children: children.length === 1 ? children[0] : children
	}
});

export const column = (style: Style, ...children: Child[]) =>
	box({ flexDirection: 'column', ...style }, ...children);

/** A piece of a page put exactly where it goes. */
export const placed = (left: number, top: number, style: Style, ...children: Child[]) =>
	box({ position: 'absolute', left, top, ...style }, ...children);

/** Titles, names and figures: the condensed face, tight. */
export const display = (size: number, content: string, style: Style = {}) =>
	box(
		{ fontFamily: 'Condensed', fontWeight: 800, fontSize: size, lineHeight: 0.98, ...style },
		content
	);

export const plain = (size: number, content: string, style: Style = {}) =>
	box({ fontSize: size, fontWeight: 500, lineHeight: 1.25, ...style }, content);

/** One line that ends with dots where it would not fit. */
export const line = (size: number, width: number, content: string, style: Style = {}) =>
	plain(size, content, {
		display: 'block',
		width,
		overflow: 'hidden',
		textOverflow: 'ellipsis',
		whiteSpace: 'nowrap',
		...style
	});

/** Null where the picture could not be had: its place stays the colour of what is behind. */
export function picture(
	source: string | null,
	width: number,
	height: number,
	style: Style = {}
): Drawing | null {
	if (!source) return null;
	return { type: 'img', props: { src: source, width, height, style: { width, height, ...style } } };
}

/** One picture of a post. */
export const page = (ground: string, ink: string, ...children: Child[]) =>
	sheet(SOCIAL_HEIGHT, ground, ink, ...children);

/** One story: as tall as a phone. */
export const storyPage = (ground: string, ink: string, ...children: Child[]) =>
	sheet(STORY_HEIGHT, ground, ink, ...children);

const sheet = (height: number, ground: string, ink: string, ...children: Child[]): Drawing =>
	box(
		{
			position: 'relative',
			width: SOCIAL_WIDTH,
			height,
			backgroundColor: ground,
			color: ink,
			fontFamily: 'Text'
		},
		...children
	);

/** The logo, the site's name and its address, in the same place on every picture. */
export const signature = (site: Site, ink: string, ground: string) =>
	signedAt(SOCIAL_HEIGHT - MARGIN - LOGO_SIDE, site, ink, ground);

/** Higher up on a story: Instagram writes over its last inch. */
export const storySignature = (site: Site, ink: string, ground: string) =>
	signedAt(STORY_BOTTOM - LOGO_SIDE, site, ink, ground);

function signedAt(top: number, site: Site, ink: string, ground: string): Drawing {
	return placed(
		MARGIN,
		top,
		{ alignItems: 'center', gap: SIGNATURE_GAP },
		logo(LOGO_SIDE, ink, ground),
		column(
			{ gap: 2 },
			display(36, site.name, { fontWeight: 700 }),
			plain(ADDRESS_SIZE, site.address, { lineHeight: 1.1 })
		)
	);
}

/** What the signature takes from the left edge, for whoever has to draw a ground under it. */
export const signatureWidth = ({ address }: Site) =>
	MARGIN + LOGO_SIDE + SIGNATURE_GAP + ADDRESS_SIZE * emsOf(address);

/** The logo in the page's two colours, so that it sits on every aspect. */
const logo = (side: number, ink: string, ground: string) =>
	picture(
		inlined(flatLogoFile.replaceAll(LOGO_TILE, ink).replaceAll(LOGO_MARK, ground)),
		side,
		side
	);

/** The logo's drawing alone, lit: made for `DEEP`, the colour behind it in the logo. */
export const emblem = (side: number) => picture(inlined(emblemFile), side, side);

const inlined = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

export const titled = (title: string, note: string): Drawing =>
	placed(
		MARGIN,
		MARGIN,
		{ flexDirection: 'column', width: CONTENT_WIDTH, gap: 18 },
		display(fitted(title, CONTENT_WIDTH, 112, 64), title),
		plain(34, note, { color: DARK.muted })
	);

/** A value over what it is, the way every figure of these pictures is written. */
export const figure = ({ value, label }: Figure, size: number): Drawing =>
	column({ gap: 4 }, display(size, value), plain(size * 0.44, label));

/**
 * The size at which a text fills a line without leaving it. Satori cannot say how wide a
 * text comes out, so the width is added up from what the letters of the face measure.
 */
export function fitted(content: string, width: number, largest: number, smallest: number): number {
	return Math.round(Math.min(largest, Math.max(smallest, width / emsOf(content))));
}

const emsOf = (content: string) => [...content].reduce((sum, letter) => sum + widthOf(letter), 0);

function widthOf(letter: string): number {
	if ("iljI.,:;'’|!()[] ".includes(letter)) return 0.29;
	if ('MWmw@%'.includes(letter)) return 0.82;
	if (letter >= 'A' && letter <= 'Z') return 0.62;
	return 0.55;
}

/** A shape cut out of a box, its corners in pixels: satori misreads percentages here. */
export const corners = (...points: [x: number, y: number][]) =>
	`polygon(${points.map(([x, y]) => `${x}px ${y}px`).join(', ')})`;

/** What a deck's aspect paints: the ground, and the ink that reads on it. */
export function aspectColours(aspect: string): { ground: string; ink: string } {
	return ASPECT_COLOURS[aspect] ?? { ground: '#4d5b62', ink: '#ffffff' };
}

type Font = { name: string; data: Buffer; weight: 500 | 700 | 800; style: 'normal' };

let fonts: Promise<Font[]> | null = null;

/**
 * Read once per process, `woff` because satori does not read `woff2`. The extended set is
 * a family of its own: satori looks there by itself for the letters the first one lacks.
 */
export function loadFonts(): Promise<Font[]> {
	fonts ??= Promise.all(
		FACES.map(async ({ name, file, weight }) => ({
			name,
			weight,
			style: 'normal' as const,
			data: await readFile(createRequire(import.meta.url).resolve(`@fontsource/${file}`))
		}))
	);
	return fonts;
}

export const MARGIN = 60;
export const CONTENT_WIDTH = SOCIAL_WIDTH - 2 * MARGIN;
/** Between these two Instagram leaves a story alone: above it writes who posted it, below the reply. */
export const STORY_TOP = 250;
export const STORY_BOTTOM = 1700;
const LOGO_SIDE = 64;
const SIGNATURE_GAP = 16;
const ADDRESS_SIZE = 26;
/** The two colours `logo-flat.svg` is drawn in. */
const LOGO_TILE = '#00868c';
const LOGO_MARK = '#f7fdfd';

/** The site's dark theme, as flat colours: neither satori nor resvg reads `oklch`. */
export const DARK = {
	ground: '#14181b',
	raised: '#20272b',
	ink: '#f1f4f5',
	muted: '#a7b4b9',
	above: '#5fd08a',
	below: '#ff8a7a'
};

/** The logo's teal, deep enough to be written on. */
export const TEAL = '#0b6a74';
/** What the logo shines on. */
export const DEEP = '#061519';

const ASPECT_COLOURS: Record<string, { ground: string; ink: string }> = {
	Vigilance: { ground: '#2355c5', ink: '#ffffff' },
	Command: { ground: '#17743b', ink: '#ffffff' },
	Aggression: { ground: '#c02d24', ink: '#ffffff' },
	Cunning: { ground: '#f3b833', ink: '#1c1503' }
};

const FACES = [
	{ name: 'Text', file: 'barlow/files/barlow-latin-500-normal.woff', weight: 500 },
	{ name: 'Text', file: 'barlow/files/barlow-latin-700-normal.woff', weight: 700 },
	{
		name: 'Condensed',
		file: 'barlow-semi-condensed/files/barlow-semi-condensed-latin-700-normal.woff',
		weight: 700
	},
	{
		name: 'Condensed',
		file: 'barlow-semi-condensed/files/barlow-semi-condensed-latin-800-normal.woff',
		weight: 800
	},
	{ name: 'Extended', file: 'barlow/files/barlow-latin-ext-700-normal.woff', weight: 700 }
] as const;
