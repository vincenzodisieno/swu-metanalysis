import {
	SOCIAL_HEIGHT,
	SOCIAL_WIDTH,
	type Figure,
	type LadderSlide,
	type NumberSlide,
	type Side,
	type SidesSlide,
	type StoryNumberSlide,
	type TallySlide
} from '$shared/social';
import {
	box,
	column,
	CONTENT_WIDTH,
	DARK,
	DEEP,
	display,
	emblem,
	fitted,
	MARGIN,
	page,
	picture,
	placed,
	plain,
	signature,
	STORY_TOP,
	storyPage,
	storySignature,
	TEAL,
	titled,
	type Drawing,
	type Site
} from './drawing';
import { leaderPicture } from './pictures';

/** One figure, as large as the page takes it. */
export const numberPage = (slide: NumberSlide, site: Site): Drawing =>
	page(
		TEAL,
		'#ffffff',
		placed(
			MARGIN,
			MARGIN,
			{ width: CONTENT_WIDTH },
			display(fitted(slide.title, CONTENT_WIDTH, 112, 70), slide.title)
		),
		placed(
			MARGIN,
			NUMBER_TOP,
			{ flexDirection: 'column', width: CONTENT_WIDTH },
			...meaningOf(slide, { largest: 520, text: 64, note: 32 })
		),
		signature(site, '#ffffff', TEAL)
	);

export const numberStory = (slide: StoryNumberSlide, site: Site): Drawing =>
	storyPage(
		TEAL,
		'#ffffff',
		placed(
			MARGIN,
			STORY_TOP,
			{ width: CONTENT_WIDTH },
			display(fitted(slide.title, CONTENT_WIDTH, 124, 76), slide.title)
		),
		placed(
			MARGIN,
			STORY_NUMBER_TOP,
			{ flexDirection: 'column', width: CONTENT_WIDTH },
			...meaningOf(slide, { largest: 560, text: 76, note: 36 })
		),
		storySignature(site, '#ffffff', TEAL)
	);

type Sizes = { largest: number; text: number; note: number };

const meaningOf = (
	{ value, text, note }: Omit<NumberSlide, 'kind' | 'title'>,
	sizes: Sizes
): Drawing[] => [
	display(fitted(value, CONTENT_WIDTH, sizes.largest, 200), value, { letterSpacing: -6 }),
	plain(sizes.text, text, { fontWeight: 700, lineHeight: 1.15, marginTop: 36 }),
	plain(sizes.note, note, { marginTop: 28 })
];

/** A bar a case, on a track as long as "always". */
export function ladderPage(slide: LadderSlide, site: Site): Drawing {
	const room = SOCIAL_HEIGHT - LADDER_TOP - LADDER_BOTTOM;
	const height = Math.min(TALLEST_STEP, room / slide.steps.length);
	return page(
		DARK.ground,
		DARK.ink,
		titled(slide.title, slide.note),
		placed(
			MARGIN,
			LADDER_TOP,
			{ flexDirection: 'column', width: CONTENT_WIDTH },
			...slide.steps.map((step) => stepOf(step, height))
		),
		signature(site, DARK.ink, DARK.ground)
	);
}

function stepOf(
	{ label, detail, percentage, figure }: LadderSlide['steps'][number],
	height: number
): Drawing {
	const size = Math.min(84, height * 0.44);
	const track = Math.min(40, height * 0.2);
	return column(
		{ width: CONTENT_WIDTH, height, gap: 10 },
		box(
			{ width: CONTENT_WIDTH, alignItems: 'flex-end', justifyContent: 'space-between' },
			box(
				{ alignItems: 'flex-end', gap: 22 },
				display(size, label),
				plain(28, detail, { color: DARK.muted, paddingBottom: 4 })
			),
			display(size, figure)
		),
		box(
			{
				width: CONTENT_WIDTH,
				height: track,
				borderRadius: track / 2,
				backgroundColor: DARK.raised
			},
			// Shorter than tall it would no longer have round ends.
			box({
				width: Math.max(track, (percentage / 100) * CONTENT_WIDTH),
				height: track,
				borderRadius: track / 2,
				backgroundColor: LIT
			})
		)
	);
}

/** A few figures, the logo shining behind the last. */
export const tallyPage = (slide: TallySlide, site: Site): Drawing =>
	page(
		DEEP,
		'#ffffff',
		placed(
			SOCIAL_WIDTH - TALLY_EMBLEM + 40,
			SOCIAL_HEIGHT - TALLY_EMBLEM - 10,
			{},
			emblem(TALLY_EMBLEM)
		),
		titled(slide.title, slide.note),
		placed(
			MARGIN,
			TALLY_TOP,
			{ flexDirection: 'column', gap: 16 },
			...slide.figures.map(({ value, label }: Figure) =>
				column(
					{},
					display(150, value, { letterSpacing: -3 }),
					plain(40, label, { fontWeight: 700, color: LIT })
				)
			)
		),
		signature(site, '#ffffff', DEEP)
	);

/** Day on the left, night on the right, and the same figures on both. */
export async function sidesPage(slide: SidesSlide, site: Site): Promise<Drawing> {
	const [light, dark] = slide.sides;
	return page(
		DARK.ground,
		DARK.ink,
		titled(slide.title, slide.note),
		await sideOf(light, 0, LIGHT_SIDE),
		await sideOf(dark, HALF, DARK_SIDE),
		...slide.labels.map((label, index) =>
			placed(
				0,
				FIGURES_TOP + index * FIGURE_HEIGHT,
				{
					width: SOCIAL_WIDTH,
					height: FIGURE_HEIGHT,
					alignItems: 'center',
					justifyContent: 'center'
				},
				box(
					{
						backgroundColor: TEAL,
						color: '#ffffff',
						borderRadius: 999,
						height: 54,
						paddingLeft: 26,
						paddingRight: 26,
						alignItems: 'center'
					},
					plain(30, label, { fontWeight: 700 })
				)
			)
		),
		signature(site, DARK.ink, DARK.ground)
	);
}

type Colours = { ground: string; ink: string };

async function sideOf(side: Side, left: number, { ground, ink }: Colours): Promise<Drawing> {
	const isLeft = left === 0;
	return placed(
		left,
		SIDES_TOP,
		{
			flexDirection: 'column',
			width: HALF,
			height: SIDES_HEIGHT,
			backgroundColor: ground,
			color: ink
		},
		picture(await leaderPicture(side.deck, HALF, SIDE_ART), HALF, SIDE_ART),
		box(
			{ height: SIDE_NAME, alignItems: 'center', justifyContent: 'center' },
			display(64, side.name)
		),
		...side.figures.map((value) =>
			box(
				{
					height: FIGURE_HEIGHT,
					alignItems: 'center',
					justifyContent: isLeft ? 'flex-start' : 'flex-end',
					paddingLeft: MARGIN,
					paddingRight: MARGIN
				},
				display(76, value)
			)
		)
	);
}

const NUMBER_TOP = 300;
const STORY_NUMBER_TOP = 560;

/** The logo's teal with the light on: what a bar is filled with on a dark ground. */
const LIT = '#4fc4c9';
const LADDER_TOP = 270;
const LADDER_BOTTOM = 160;
const TALLEST_STEP = 230;

const TALLY_TOP = 270;
const TALLY_EMBLEM = 620;

const HALF = SOCIAL_WIDTH / 2;
const SIDES_TOP = 236;
const SIDE_ART = 400;
const SIDE_NAME = 104;
const FIGURE_HEIGHT = 108;
const SIDES_HEIGHT = 960;
const FIGURES_TOP = SIDES_TOP + SIDE_ART + SIDE_NAME;
const LIGHT_SIDE = { ground: '#eef3f4', ink: '#14181b' };
const DARK_SIDE = { ground: '#07090a', ink: '#f1f4f5' };
