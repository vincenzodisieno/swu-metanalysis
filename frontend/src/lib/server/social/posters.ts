import {
	SOCIAL_HEIGHT,
	SOCIAL_WIDTH,
	type ClosingSlide,
	type SocialDeck,
	type SpotlightSlide,
	type VersusSlide,
	type WinnerSlide
} from '$shared/social';
import {
	aspectColours,
	box,
	column,
	CONTENT_WIDTH,
	corners,
	display,
	figure,
	fitted,
	MARGIN,
	page,
	picture,
	placed,
	plain,
	signature,
	TEAL,
	type Drawing
} from './drawing';
import { leaderPicture } from './pictures';

/** One champion: the leader above, and below it their name on the colour of the deck. */
export async function winnerPage(slide: WinnerSlide, siteName: string): Promise<Drawing> {
	const { ground, ink } = aspectColours(slide.deck.aspect);
	const figures = [
		{ value: shortName(slide.deck), label: slide.deck.base ?? '' },
		...slide.figures
	];

	return page(
		ground,
		ink,
		placed(
			0,
			0,
			{},
			picture(await leaderPicture(slide.deck, SOCIAL_WIDTH, ART_HEIGHT), SOCIAL_WIDTH, ART_HEIGHT)
		),
		placed(0, PANEL_TOP, {
			width: SOCIAL_WIDTH,
			height: PANEL_HEIGHT,
			backgroundColor: ground,
			clipPath: corners(
				[0, PANEL_SLANT],
				[SOCIAL_WIDTH, 0],
				[SOCIAL_WIDTH, PANEL_HEIGHT],
				[0, PANEL_HEIGHT]
			)
		}),
		placed(
			MARGIN,
			PANEL_TOP + PANEL_SLANT + 26,
			{ flexDirection: 'column', width: CONTENT_WIDTH, gap: 14 },
			display(fitted(slide.player, CONTENT_WIDTH, 146, 60), slide.player),
			plain(42, slide.feat),
			box({ gap: 64, marginTop: 26 }, ...figures.map((entry) => figure(entry, 66)))
		),
		signature(siteName, ink, ground)
	);
}

/** Two decks, one above the other, each with its share of the matches they played. */
export async function versusPage(slide: VersusSlide, siteName: string): Promise<Drawing> {
	const [above, below] = slide.decks;
	const top = aspectColours(above.aspect);
	const bottom = aspectColours(below.aspect);
	const artWidth = SOCIAL_WIDTH - RATE_WIDTH + RATE_SLANT;
	const lowHeight = SOCIAL_HEIGHT - HALF;

	return page(
		bottom.ground,
		bottom.ink,
		placed(0, 0, {}, picture(await leaderPicture(above, artWidth, HALF), artWidth, HALF)),
		placed(
			SOCIAL_WIDTH - RATE_WIDTH,
			0,
			{
				width: RATE_WIDTH,
				height: HALF,
				backgroundColor: top.ground,
				color: top.ink,
				paddingLeft: RATE_SLANT + 24,
				clipPath: corners([RATE_SLANT, 0], [RATE_WIDTH, 0], [RATE_WIDTH, HALF], [0, HALF]),
				alignItems: 'center'
			},
			side(above, slide.rates[0])
		),
		placed(
			RATE_WIDTH - RATE_SLANT,
			HALF,
			{},
			picture(await leaderPicture(below, artWidth, lowHeight), artWidth, lowHeight)
		),
		placed(
			0,
			HALF,
			{
				width: RATE_WIDTH,
				height: lowHeight,
				backgroundColor: bottom.ground,
				color: bottom.ink,
				paddingLeft: MARGIN,
				paddingBottom: 60,
				clipPath: corners(
					[0, 0],
					[RATE_WIDTH, 0],
					[RATE_WIDTH - RATE_SLANT, lowHeight],
					[0, lowHeight]
				),
				alignItems: 'center'
			},
			side(below, slide.rates[1], slide.note)
		),
		signature(siteName, bottom.ink, bottom.ground)
	);
}

const side = (deck: SocialDeck, rate: string, note?: string) =>
	column(
		{ width: RATE_WIDTH - RATE_SLANT - MARGIN - 20, gap: 12 },
		display(206, rate, { letterSpacing: -4 }),
		display(
			fitted(shortName(deck), RATE_WIDTH - RATE_SLANT - MARGIN - 30, 62, 40),
			shortName(deck)
		),
		plain(36, deck.base ?? ''),
		note ? plain(28, note, { marginTop: 10 }) : null
	);

/** A deck worth a second look, in one great bar of the logo. */
export async function spotlightPage(slide: SpotlightSlide, siteName: string): Promise<Drawing> {
	const { ground, ink } = aspectColours(slide.deck.aspect);
	return page(
		ground,
		ink,
		placed(
			MARGIN,
			MARGIN,
			{ width: CONTENT_WIDTH },
			display(124, slide.headline, { lineHeight: 0.95 })
		),
		placed(
			SOCIAL_WIDTH - MARGIN - PILL_WIDTH,
			SOCIAL_HEIGHT - MARGIN - PILL_HEIGHT,
			{},
			picture(await leaderPicture(slide.deck, PILL_WIDTH, PILL_HEIGHT), PILL_WIDTH, PILL_HEIGHT, {
				borderRadius: PILL_WIDTH / 2
			})
		),
		placed(
			MARGIN,
			SOCIAL_HEIGHT - MARGIN - PILL_HEIGHT,
			{ flexDirection: 'column', width: SPOTLIGHT_TEXT, gap: 34 },
			column(
				{ gap: 8 },
				display(fitted(shortName(slide.deck), SPOTLIGHT_TEXT, 76, 44), shortName(slide.deck)),
				plain(38, slide.deck.base ?? '')
			),
			...slide.figures.map((entry, index) => figure(entry, index === 0 ? 132 : 76))
		),
		signature(siteName, ink, ground)
	);
}

export function closingPage(slide: ClosingSlide, siteName: string): Drawing {
	return page(
		TEAL,
		'#ffffff',
		placed(
			MARGIN,
			MARGIN,
			{ flexDirection: 'column', width: CONTENT_WIDTH, gap: 30 },
			display(150, slide.title, { lineHeight: 0.94 }),
			plain(44, slide.text, { width: 780 })
		),
		placed(
			SOCIAL_WIDTH - MARGIN - 3 * CLOSING_BAR - 2 * CLOSING_GAP,
			SOCIAL_HEIGHT - MARGIN - CLOSING_BARS[2],
			{ alignItems: 'flex-end', gap: CLOSING_GAP },
			...CLOSING_BARS.map((height) =>
				box({
					width: CLOSING_BAR,
					height,
					borderRadius: CLOSING_BAR / 2,
					backgroundColor: '#ffffff'
				})
			)
		),
		placed(
			MARGIN,
			SOCIAL_HEIGHT - 300,
			{ width: 430 },
			plain(26, 'Unofficial fan project, not affiliated with Lucasfilm or Fantasy Flight Games.')
		),
		signature(siteName, '#ffffff', TEAL)
	);
}

const shortName = (deck: SocialDeck) => (deck.leader ?? '').split(',')[0];

const ART_HEIGHT = 790;
const PANEL_TOP = 700;
const PANEL_HEIGHT = SOCIAL_HEIGHT - PANEL_TOP;
const PANEL_SLANT = 90;

const HALF = 660;
const RATE_WIDTH = 560;
const RATE_SLANT = 90;

const PILL_WIDTH = 460;
const PILL_HEIGHT = 850;
const SPOTLIGHT_TEXT = CONTENT_WIDTH - PILL_WIDTH - 40;

const CLOSING_BAR = 120;
const CLOSING_GAP = 40;
const CLOSING_BARS = [230, 390, 580];
