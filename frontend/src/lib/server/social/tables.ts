import {
	SOCIAL_HEIGHT,
	type AgendaSlide,
	type CardsSlide,
	type ChoicesSlide,
	type RowsSlide
} from '$shared/social';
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
	plain,
	signature,
	TEAL,
	titled,
	type Drawing
} from './drawing';
import { cardPicture, leaderPicture } from './pictures';

export async function rowsPage(slide: RowsSlide, siteName: string): Promise<Drawing> {
	const room = SOCIAL_HEIGHT - ROWS_TOP - ROWS_BOTTOM;
	const height = Math.min(TALLEST_ROW, room / slide.rows.length - ROW_GAP);
	const rows = await Promise.all(slide.rows.map((row) => rowOf(row, height)));
	return page(
		DARK.ground,
		DARK.ink,
		titled(slide.title, slide.note),
		placed(
			MARGIN,
			ROWS_TOP,
			{ flexDirection: 'column', width: CONTENT_WIDTH },
			box(
				{ justifyContent: 'flex-end', marginBottom: 12, color: DARK.muted },
				...slide.columns.map((name) =>
					plain(26, name, {
						width: figureWidthFor(slide.columns.length),
						justifyContent: 'flex-end'
					})
				)
			),
			column({ gap: ROW_GAP }, ...rows)
		),
		signature(siteName, DARK.ink, DARK.ground)
	);
}

async function rowOf(row: RowsSlide['rows'][number], height: number): Promise<Drawing> {
	// Fewer rows are taller, and what they hold grows with them.
	const scale = Math.min(1.35, height / SHORTEST_ROW);
	const faceWidth = Math.min(WIDEST_FACE, height * FACE_RATIO);
	const figureWidth = figureWidthFor(row.figures.length);
	const textWidth = CONTENT_WIDTH - faceWidth - 24 - row.figures.length * figureWidth;
	const face = await leaderPicture(row.deck, faceWidth, height);
	return box(
		{ height, alignItems: 'center' },
		// The aspect runs under the leader's face, as it does beside every deck of the site.
		column(
			{
				width: faceWidth,
				height,
				borderRadius: 12,
				overflow: 'hidden',
				position: 'relative',
				backgroundColor: DARK.raised
			},
			picture(face, faceWidth, height),
			placed(0, height - 9, {
				width: faceWidth,
				height: 9,
				backgroundColor: aspectColours(row.deck.aspect).ground
			})
		),
		column(
			{ width: textWidth, marginLeft: 24, gap: 2 },
			display(fitted(row.name, textWidth, 48 * scale, 30), row.name, { lineHeight: 1.1 }),
			line(fitted(row.detail, textWidth, 28 * Math.min(scale, 1.15), 24), textWidth, row.detail, {
				color: DARK.muted
			})
		),
		...row.figures.map((value, index) =>
			display(50, value, {
				width: figureWidth,
				justifyContent: 'flex-end',
				color: index === row.figures.length - 1 && row.tone ? DARK[row.tone] : DARK.ink
			})
		)
	);
}

/** Whole cards, large enough to be read on a phone. */
export async function cardsPage(slide: CardsSlide, siteName: string): Promise<Drawing> {
	const cards = await Promise.all(
		slide.cards.map(async (card) =>
			column(
				{ width: CARD_WIDTH, alignItems: 'center', gap: 10 },
				picture(await cardPicture(card.art, CARD_WIDTH), CARD_WIDTH, CARD_HEIGHT, {
					borderRadius: 16
				}),
				plain(30, card.figure, { fontWeight: 700 })
			)
		)
	);
	return page(
		DARK.ground,
		DARK.ink,
		titled(slide.title, slide.note),
		placed(
			MARGIN,
			CARDS_TOP,
			{
				width: CONTENT_WIDTH,
				flexWrap: 'wrap',
				justifyContent: 'space-between',
				rowGap: 18
			},
			...cards
		),
		signature(siteName, DARK.ink, DARK.ground)
	);
}

/** What a list plays and the others do not, and the other way round. */
export async function choicesPage(slide: ChoicesSlide, siteName: string): Promise<Drawing> {
	const room = SOCIAL_HEIGHT - CHOICES_TOP - ROWS_BOTTOM + ROW_GAP;
	const height = Math.min(TALLEST_CHOICE, room / slide.choices.length - ROW_GAP);
	const rows = await Promise.all(slide.choices.map((choice) => choiceOf(choice, height)));
	return page(
		DARK.ground,
		DARK.ink,
		titled(slide.title, slide.note),
		placed(MARGIN, CHOICES_TOP, { flexDirection: 'column', gap: ROW_GAP }, ...rows),
		signature(siteName, DARK.ink, DARK.ground)
	);
}

async function choiceOf(
	{ name, art, detail, figure, isIn }: ChoicesSlide['choices'][number],
	height: number
): Promise<Drawing> {
	const cardWidth = height * CARD_RATIO;
	const textWidth = CONTENT_WIDTH - cardWidth - 28 - CHOICE_FIGURE;
	const [title, subtitle] = name.split(', ');
	return box(
		{ width: CONTENT_WIDTH, height, alignItems: 'center' },
		picture(await cardPicture(art, Math.round(cardWidth * 1.5)), cardWidth, height, {
			borderRadius: 10,
			opacity: isIn ? 1 : 0.45
		}),
		column(
			{ width: textWidth, marginLeft: 28, gap: 4 },
			display(fitted(title, textWidth, 50, 32), title, { lineHeight: 1.1 }),
			subtitle ? line(28, textWidth, subtitle, { color: DARK.muted }) : null,
			plain(28, detail, { fontWeight: 700, marginTop: 6 })
		),
		column(
			{ width: CHOICE_FIGURE, alignItems: 'flex-end', gap: 2 },
			display(72, figure.value),
			plain(24, figure.label, { color: DARK.muted })
		)
	);
}

/** Where to play, a town a line. */
export function agendaPage(slide: AgendaSlide, siteName: string): Drawing {
	const events = slide.days.reduce((sum, day) => sum + day.events.length, 0);
	const room = SOCIAL_HEIGHT - AGENDA_TOP - AGENDA_BOTTOM - slide.days.length * AGENDA_DAY;
	const height = Math.min(TALLEST_EVENT, room / events);
	return page(
		DARK.ground,
		DARK.ink,
		titled(slide.title, slide.note),
		placed(
			MARGIN,
			AGENDA_TOP,
			{ flexDirection: 'column', width: CONTENT_WIDTH },
			...slide.days.flatMap((day) => [
				box(
					{ height: AGENDA_DAY, alignItems: 'center' },
					box(
						{
							backgroundColor: TEAL,
							borderRadius: 999,
							paddingLeft: 24,
							paddingRight: 24,
							height: 50,
							alignItems: 'center'
						},
						plain(30, day.name, { fontWeight: 700, color: '#ffffff' })
					)
				),
				...day.events.map((event) => eventOf(event, height))
			])
		),
		signature(siteName, DARK.ink, DARK.ground)
	);
}

const eventOf = ({ place, detail }: AgendaEvent, height: number) =>
	column(
		{
			width: CONTENT_WIDTH,
			height,
			justifyContent: 'center',
			gap: 2,
			borderBottom: `2px solid ${DARK.raised}`
		},
		display(fitted(place, CONTENT_WIDTH, Math.min(50, height * 0.5), 30), place, {
			lineHeight: 1.1
		}),
		plain(Math.min(28, height * 0.3), detail, { color: DARK.muted })
	);

type AgendaEvent = AgendaSlide['days'][number]['events'][number];

const ROWS_TOP = 242;
const ROWS_BOTTOM = 198;
const SHORTEST_ROW = 102;
const TALLEST_ROW = 190;
const ROW_GAP = 12;
const FACE_RATIO = 1.4;
const WIDEST_FACE = 210;
/** A figure on its own is a count of players; beside another it may be "56.5%". */
const figureWidthFor = (figures: number) => (figures > 1 ? 170 : 110);

const CARD_RATIO = 0.716;
const CARDS_TOP = 256;
const CARD_WIDTH = 290;
const CARD_HEIGHT = Math.round(CARD_WIDTH / CARD_RATIO);

const CHOICES_TOP = 232;
const TALLEST_CHOICE = 260;
const CHOICE_FIGURE = 270;

const AGENDA_TOP = 216;
const AGENDA_BOTTOM = 140;
const AGENDA_DAY = 84;
const TALLEST_EVENT = 116;
