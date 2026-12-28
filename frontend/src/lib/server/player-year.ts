import { leaderParts } from '$lib/archetype';
import { m } from '$lib/paraglide/messages';
import {
	aheadSentence,
	finishOf,
	yearFigures,
	type PlayerYear,
	type YearFigure
} from '$lib/player-year';
import { SOCIAL_HEIGHT, SOCIAL_WIDTH } from '$shared/social';
import {
	CONTENT_WIDTH,
	DEEP,
	MARGIN,
	TEAL,
	box,
	column,
	corners,
	display,
	emblem,
	figure,
	fitted,
	line,
	page,
	picture,
	placed,
	plain,
	signature,
	type Drawing,
	type Site
} from './social/drawing';
import { deckColours } from './social/decks';
import { leaderPicture } from './social/pictures';
import { jpegOf } from './social/render';

/** The picture a player shares: tall, the way Instagram shows it largest. */
export async function yearPicture(year: PlayerYear, site: Site): Promise<Buffer> {
	const { ground, ink } = await coloursOf(year);
	const figures = yearFigures(year);
	const panelTop = figures.length > 3 ? PANEL_TOP : PANEL_TOP + FIGURES_ROW;
	const artHeight = panelTop + PANEL_SLANT;
	const panelHeight = SOCIAL_HEIGHT - panelTop;
	const drawing = page(
		ground,
		ink,
		placed(0, 0, {}, await artOf(year, SOCIAL_WIDTH, artHeight)),
		placed(0, panelTop, {
			width: SOCIAL_WIDTH,
			height: panelHeight,
			backgroundColor: ground,
			clipPath: corners(
				[0, PANEL_SLANT],
				[SOCIAL_WIDTH, 0],
				[SOCIAL_WIDTH, panelHeight],
				[0, panelHeight]
			)
		}),
		placed(
			MARGIN,
			artHeight + 16,
			{ flexDirection: 'column', width: CONTENT_WIDTH },
			headline(year, CONTENT_WIDTH, 128),
			column(
				{ gap: 22, marginTop: 34 },
				figuresRow(figures.slice(0, 3), CONTENT_WIDTH, 82),
				figures.length > 3 ? figuresRow(figures.slice(3), CONTENT_WIDTH, 82) : null
			),
			column(
				{ gap: 6, marginTop: 34 },
				...sentencesOf(year).map((sentence) => line(33, CONTENT_WIDTH, sentence))
			)
		),
		signature(site, ink, ground)
	);
	return jpegOf(drawing, SOCIAL_WIDTH, SOCIAL_HEIGHT);
}

/** The same year lying down, for the chat windows that draw a picture under a link. */
export async function yearPreview(year: PlayerYear, site: Site): Promise<Buffer> {
	const { ground, ink } = await coloursOf(year);
	const drawing = box(
		{
			position: 'relative',
			width: PREVIEW_WIDTH,
			height: PREVIEW_HEIGHT,
			backgroundColor: ground,
			color: ink,
			fontFamily: 'Text'
		},
		placed(PREVIEW_WIDTH - PREVIEW_ART, 0, {}, await artOf(year, PREVIEW_ART, PREVIEW_HEIGHT)),
		placed(0, 0, {
			width: PREVIEW_PANEL,
			height: PREVIEW_HEIGHT,
			backgroundColor: ground,
			clipPath: corners(
				[0, 0],
				[PREVIEW_PANEL, 0],
				[PREVIEW_PANEL - PREVIEW_SLANT, PREVIEW_HEIGHT],
				[0, PREVIEW_HEIGHT]
			)
		}),
		placed(
			MARGIN,
			0,
			{
				flexDirection: 'column',
				justifyContent: 'space-between',
				width: PREVIEW_TEXT,
				height: PREVIEW_HEIGHT,
				paddingTop: MARGIN,
				paddingBottom: MARGIN
			},
			headline(year, PREVIEW_TEXT, 104),
			figuresRow(yearFigures(year).slice(0, 3), PREVIEW_TEXT, 66),
			plain(28, `${site.name}, ${site.address}`)
		)
	);
	return jpegOf(drawing, PREVIEW_WIDTH, PREVIEW_HEIGHT);
}

const headline = ({ player, year }: PlayerYear, width: number, largest: number): Drawing =>
	column(
		{ gap: 12 },
		display(fitted(player.name, width, largest, 48), player.name),
		plain(38, m.year_picture_line({ year }), { lineHeight: 1.1 })
	);

/** Three to a row, each in its own third. */
const figuresRow = (figures: YearFigure[], width: number, size: number): Drawing =>
	box({ width }, ...figures.map((entry) => column({ width: width / 3 }, figure(entry, size))));

function sentencesOf(year: PlayerYear): string[] {
	const sentences: string[] = [];
	if (year.best) {
		sentences.push(m.year_picture_best({ finish: finishOf(year.best), event: year.best.type }));
	}
	if (year.deck) {
		sentences.push(m.year_picture_deck({ leader: leaderParts(year.deck.leader).character }));
	}
	const ahead = aheadSentence(year);
	if (ahead) sentences.push(ahead);
	return sentences;
}

/** Whoever only played formats that publish no lists has no leader to be drawn with. */
async function artOf({ deck }: PlayerYear, width: number, height: number): Promise<Drawing> {
	const art = deck && (await leaderPicture(deck, width, height));
	if (art) return picture(art, width, height)!;
	const side = Math.min(width, height) * 0.7;
	return box(
		{ width, height, alignItems: 'center', justifyContent: 'center', backgroundColor: DEEP },
		emblem(side)
	);
}

const coloursOf = async ({ deck }: PlayerYear) =>
	deck ? await deckColours(deck) : { ground: TEAL, ink: '#ffffff' };

const PANEL_TOP = 410;
const PANEL_SLANT = 100;
/** What the second row of figures takes, given to the leader where there is none. */
const FIGURES_ROW = 150;

/** What every chat window asks for. */
const PREVIEW_WIDTH = 1200;
const PREVIEW_HEIGHT = 630;
const PREVIEW_ART = 520;
const PREVIEW_PANEL = 800;
const PREVIEW_SLANT = 110;
const PREVIEW_TEXT = 620;
