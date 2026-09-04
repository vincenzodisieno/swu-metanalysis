import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';

/**
 * The picture that shows up when somebody pastes a link.
 *
 * Drawn rather than screenshotted. The obvious way to make one of these is to
 * point a headless browser at a page, and this repository already has one - but
 * a Chromium holds around two gigabytes resident, which is what once had the
 * kernel kill the import worker, and doing it per link preview would put that
 * in front of the API. Satori lays the text out and resvg turns the result into
 * a PNG, both in-process and in tens of milliseconds.
 *
 * What it draws is deliberately plain: a line saying what kind of page this is,
 * the thing's own name, a line of figures, and the site's name. A preview is
 * read at thumbnail size in a chat window, so anything smaller than this would
 * not survive the scaling.
 */

const WIDTH = 1200;
const HEIGHT = 630;

/**
 * The dark theme, as flat colours.
 *
 * Written out rather than read from the stylesheet: the tokens are `oklch`,
 * which neither satori nor resvg resolves, and a picture is one fixed frame -
 * it has no reader whose theme it could follow.
 */
const COLORS = {
	background: '#14181b',
	foreground: '#f1f4f5',
	muted: '#93a2a8',
	primary: '#4cc4cf'
};

type FontSet = { name: string; data: Buffer; weight: 400 | 600 | 700; style: 'normal' }[];

let fonts: FontSet | null = null;

/** Read once per process; the files are a few hundred kilobytes each. */
async function loadFonts(): Promise<FontSet> {
	if (fonts) return fonts;

	// `woff`, not `woff2`: satori reads the first and not the second.
	const require = createRequire(import.meta.url);
	const file = (weight: number) =>
		require.resolve(`@fontsource/inter/files/inter-latin-${weight}-normal.woff`);

	const [regular, semibold, bold] = await Promise.all([
		readFile(file(400)),
		readFile(file(600)),
		readFile(file(700))
	]);

	fonts = [
		{ name: 'Inter', data: regular, weight: 400, style: 'normal' },
		{ name: 'Inter', data: semibold, weight: 600, style: 'normal' },
		{ name: 'Inter', data: bold, weight: 700, style: 'normal' }
	];

	return fonts;
}

export type OgCard = {
	/** What kind of thing this is, in small caps above the name. */
	eyebrow: string;
	title: string;
	subtitle?: string | null;
	/** Up to three figures, shown as label over value. */
	stats?: { label: string; value: string }[];
	siteName: string;
};

// Satori takes a React-shaped tree; these are the same objects React would
// have produced, written directly so this file needs no JSX and no React.
const el = (type: string, style: Record<string, unknown>, children?: unknown) => ({
	type,
	props: { style, children }
});

function layout(card: OgCard) {
	const stats = (card.stats ?? []).slice(0, 3);

	return el(
		'div',
		{
			width: '100%',
			height: '100%',
			display: 'flex',
			flexDirection: 'column',
			justifyContent: 'space-between',
			backgroundColor: COLORS.background,
			padding: '64px',
			fontFamily: 'Inter'
		},
		[
			el('div', { display: 'flex', flexDirection: 'column', gap: '18px' }, [
				el(
					'div',
					{
						fontSize: 24,
						fontWeight: 600,
						letterSpacing: '0.18em',
						textTransform: 'uppercase',
						color: COLORS.primary
					},
					card.eyebrow
				),
				el(
					'div',
					{
						fontSize: card.title.length > 46 ? 60 : 76,
						fontWeight: 700,
						lineHeight: 1.08,
						color: COLORS.foreground,
						// Three lines at most; a name longer than that is a name whose
						// tail nobody reads at thumbnail size anyway.
						display: 'block',
						lineClamp: 3
					},
					card.title
				),
				card.subtitle
					? el(
							'div',
							{ fontSize: 30, color: COLORS.muted, lineClamp: 2, display: 'block' },
							card.subtitle
						)
					: null
			]),
			el('div', { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }, [
				el(
					'div',
					{ display: 'flex', gap: '48px' },
					stats.map((stat) =>
						el('div', { display: 'flex', flexDirection: 'column', gap: '6px' }, [
							el(
								'div',
								{
									fontSize: 20,
									fontWeight: 600,
									letterSpacing: '0.12em',
									textTransform: 'uppercase',
									color: COLORS.muted
								},
								stat.label
							),
							el('div', { fontSize: 46, fontWeight: 700, color: COLORS.foreground }, stat.value)
						])
					)
				),
				el(
					'div',
					{
						display: 'flex',
						alignItems: 'center',
						gap: '14px',
						fontSize: 28,
						fontWeight: 600,
						color: COLORS.foreground
					},
					[
						el('div', {
							width: '18px',
							height: '18px',
							borderRadius: '5px',
							backgroundColor: COLORS.primary
						}),
						card.siteName
					]
				)
			])
		]
	);
}

export async function renderOgImage(card: OgCard): Promise<Buffer> {
	const svg = await satori(layout(card) as never, {
		width: WIDTH,
		height: HEIGHT,
		fonts: await loadFonts()
	});

	return Buffer.from(new Resvg(svg, { fitTo: { mode: 'width', value: WIDTH } }).render().asPng());
}

/**
 * Rendered images, kept for as long as the process lives.
 *
 * A preview is fetched once per link per platform and then again whenever the
 * card is refreshed, so the same handful of addresses are asked for over and
 * over. Bounded because the keys come from the URL and are therefore unbounded:
 * past the limit the oldest goes, which for this access pattern is the right
 * one.
 */
const MAX_CACHED = 200;
const cache = new Map<string, Buffer>();

export function cached(key: string): Buffer | undefined {
	const hit = cache.get(key);
	if (hit) {
		// Re-inserted so the eviction below drops what is genuinely idle rather
		// than what was simply stored first.
		cache.delete(key);
		cache.set(key, hit);
	}
	return hit;
}

export function store(key: string, value: Buffer): Buffer {
	cache.set(key, value);
	if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value as string);
	return value;
}

export const png = (body: Buffer) =>
	new Response(new Uint8Array(body), {
		headers: {
			'content-type': 'image/png',
			// A preview is not worth re-rendering: what it says changes when the
			// event does, and an event that has happened does not change again.
			'cache-control': 'public, max-age=86400'
		}
	});
