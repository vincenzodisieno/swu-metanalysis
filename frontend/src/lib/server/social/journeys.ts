import { SOCIAL_HEIGHT, type JourneySlide } from '$shared/social';
import {
	aspectColours,
	box,
	column,
	CONTENT_WIDTH,
	DARK,
	display,
	fitted,
	line,
	MARGIN,
	page,
	picture,
	placed,
	signature,
	titled,
	type Drawing,
	type Site
} from './drawing';
import { leaderPicture } from './pictures';

/** A way from the first round to the last: a stop a match, with who was waiting there. */
export async function journeyPage(slide: JourneySlide, site: Site): Promise<Drawing> {
	const room = SOCIAL_HEIGHT - STEPS_TOP - STEPS_BOTTOM;
	const height = Math.min(TALLEST_STEP, room / slide.matches.length);
	const steps = await Promise.all(slide.matches.map((match) => stepOf(match, height)));
	const track = height * (slide.matches.length - 1);
	return page(
		DARK.ground,
		DARK.ink,
		titled(slide.title, slide.note),
		// From the middle of the first stop to the middle of the last, behind them all.
		placed(MARGIN + STOP / 2 - TRACK / 2, STEPS_TOP + height / 2, {
			width: TRACK,
			height: track,
			backgroundColor: DARK.muted
		}),
		placed(MARGIN, STEPS_TOP, { flexDirection: 'column', width: CONTENT_WIDTH }, ...steps),
		signature(site, DARK.ink, DARK.ground)
	);
}

async function stepOf(match: JourneySlide['matches'][number], height: number): Promise<Drawing> {
	const faceHeight = height - STEP_GAP;
	const faceWidth = Math.min(WIDEST_FACE, faceHeight * FACE_RATIO);
	const textWidth = CONTENT_WIDTH - STOP - faceWidth - OUTCOME - 2 * SPACE;
	return box(
		{ width: CONTENT_WIDTH, height, alignItems: 'center' },
		stopOf(match),
		box(
			{
				width: faceWidth,
				height: faceHeight,
				marginLeft: SPACE,
				borderRadius: 12,
				overflow: 'hidden',
				position: 'relative',
				backgroundColor: DARK.raised
			},
			picture(await leaderPicture(match.deck, faceWidth, faceHeight), faceWidth, faceHeight),
			placed(0, faceHeight - 9, {
				width: faceWidth,
				height: 9,
				backgroundColor: aspectColours(match.deck.aspect).ground
			})
		),
		column(
			{ width: textWidth, marginLeft: SPACE, gap: 2 },
			display(fitted(match.opponent, textWidth, 48, 30), match.opponent, { lineHeight: 1.1 }),
			line(fitted(match.detail, textWidth, 28, 23), textWidth, match.detail, { color: DARK.muted })
		),
		outcomeOf(match)
	);
}

/** The round, on the colour of how it went. */
function stopOf({ round, result }: JourneySlide['matches'][number]): Drawing {
	return box(
		{
			width: STOP,
			height: STOP,
			borderRadius: STOP / 2,
			alignItems: 'center',
			justifyContent: 'center',
			backgroundColor: COLOURS[result],
			color: DARK.ground
		},
		display(fitted(round, STOP * 0.62, 38, 24), round)
	);
}

/** The word beside the colour: red and green look alike to one man in twelve. */
function outcomeOf({ result, score }: JourneySlide['matches'][number]): Drawing {
	return column(
		{ width: OUTCOME, alignItems: 'flex-end', color: COLOURS[result] },
		display(score ? 46 : 38, score ?? WORDS[result], { lineHeight: 1.05 }),
		score ? display(26, WORDS[result], { fontWeight: 700 }) : null
	);
}

const WORDS = { win: 'Won', loss: 'Lost', draw: 'Draw' };
const COLOURS = { win: DARK.above, loss: DARK.below, draw: DARK.muted };

/** The note names the player and the event, and may take a second line. */
const STEPS_TOP = 280;
const STEPS_BOTTOM = 156;
const TALLEST_STEP = 150;
const STEP_GAP = 14;
const STOP = 74;
const TRACK = 6;
const SPACE = 24;
const FACE_RATIO = 1.4;
const WIDEST_FACE = 180;
const OUTCOME = 120;
