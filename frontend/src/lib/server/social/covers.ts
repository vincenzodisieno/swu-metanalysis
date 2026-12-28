import {
	SOCIAL_HEIGHT,
	SOCIAL_WIDTH,
	type BarsSlide,
	type SocialDeck,
	type StripsSlide
} from '$shared/social';
import {
	box,
	column,
	CONTENT_WIDTH,
	corners,
	DARK,
	display,
	fitted,
	line,
	MARGIN,
	page,
	picture,
	placed,
	plain,
	signature,
	titled,
	type Drawing,
	type Site
} from './drawing';
import { deckColours } from './decks';
import { leaderPicture } from './pictures';

/** The logo's rising bars, with a leader in each and its figure on top. */
export async function barsPage(slide: BarsSlide, site: Site): Promise<Drawing> {
	const largest = Math.max(...slide.bars.map((bar) => bar.value));
	const width = (CONTENT_WIDTH - BAR_GAP * (slide.bars.length - 1)) / slide.bars.length;
	const bars = await Promise.all(
		slide.bars.map((bar) => barOf(bar, width, (bar.value / largest) * TALLEST_BAR))
	);

	return page(
		DARK.ground,
		DARK.ink,
		titled(slide.title, slide.note),
		placed(
			MARGIN,
			0,
			{
				width: CONTENT_WIDTH,
				height: SOCIAL_HEIGHT - BARS_BOTTOM,
				alignItems: 'flex-end',
				gap: BAR_GAP
			},
			...bars
		),
		signature(site, DARK.ink, DARK.ground)
	);
}

async function barOf(
	{ deck, figure, name, detail }: BarsSlide['bars'][number],
	width: number,
	trueHeight: number
): Promise<Drawing> {
	const height = Math.max(SMALLEST_BAR, trueHeight);
	// Shorter than wide it is a circle that shrinks with its figure, or 9% would look like 27%.
	const thickness = Math.min(width, height);
	return column(
		{ width, alignItems: 'center', gap: 16 },
		display(Math.min(76, width * 0.42), figure),
		box(
			{
				width: thickness,
				height,
				borderRadius: thickness / 2,
				overflow: 'hidden',
				backgroundColor: (await deckColours(deck)).ground
			},
			picture(await leaderPicture(deck, thickness, height), thickness, height, {
				borderRadius: thickness / 2
			})
		),
		column(
			{ height: BAR_NAME, width, alignItems: 'center', textAlign: 'center' },
			plain(30, name, { fontWeight: 700, lineHeight: 1.15, justifyContent: 'center' }),
			// A long base takes two lines, and a third would run into the signature.
			detail
				? plain(fitted(detail, width, 26, 21), detail, {
						color: DARK.muted,
						justifyContent: 'center'
					})
				: null
		)
	);
}

/** A strip a winner: their name on the colour of the deck, the leader beside it. */
export async function stripsPage(slide: StripsSlide, site: Site): Promise<Drawing> {
	const room = SOCIAL_HEIGHT - STRIPS_TOP - STRIPS_BOTTOM;
	const height = Math.min(TALLEST_STRIP, room / slide.strips.length - STRIP_GAP);
	const strips = await Promise.all(slide.strips.map((strip) => stripOf(strip, height)));

	return page(
		DARK.ground,
		DARK.ink,
		titled(slide.title, slide.note),
		placed(0, STRIPS_TOP, { flexDirection: 'column', gap: STRIP_GAP }, ...strips),
		signature(site, DARK.ink, DARK.ground)
	);
}

async function stripOf(
	{ deck, name, detail }: { deck: SocialDeck; name: string; detail: string },
	height: number
): Promise<Drawing> {
	const { ground, ink } = await deckColours(deck);
	const artWidth = SOCIAL_WIDTH - STRIP_NAME + STRIP_SLANT;
	const textWidth = STRIP_NAME - STRIP_SLANT - MARGIN - 10;
	return box(
		{ position: 'relative', width: SOCIAL_WIDTH, height, backgroundColor: DARK.raised },
		placed(
			STRIP_NAME - STRIP_SLANT,
			0,
			{},
			picture(await leaderPicture(deck, artWidth, height), artWidth, height)
		),
		placed(
			0,
			0,
			{
				width: STRIP_NAME,
				height,
				paddingLeft: MARGIN,
				flexDirection: 'column',
				justifyContent: 'center',
				gap: Math.min(6, height * 0.03),
				backgroundColor: ground,
				color: ink,
				clipPath: corners([0, 0], [STRIP_NAME, 0], [STRIP_NAME - STRIP_SLANT, height], [0, height])
			},
			display(fitted(name, textWidth, Math.min(66, height * 0.5), 34), name),
			line(Math.min(30, height * 0.27), textWidth, detail)
		)
	);
}

const BAR_GAP = 22;
const TALLEST_BAR = 680;
const SMALLEST_BAR = 36;
const BAR_NAME = 104;
const BARS_BOTTOM = 140;

const STRIPS_TOP = 270;
const STRIPS_BOTTOM = 140;
const STRIP_GAP = 10;
const TALLEST_STRIP = 190;
const STRIP_NAME = 600;
const STRIP_SLANT = 70;
