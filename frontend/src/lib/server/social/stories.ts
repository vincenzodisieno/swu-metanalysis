import {
	SOCIAL_WIDTH,
	STORY_HEIGHT,
	type SocialDeck,
	type StoryCardSlide,
	type StoryChampionSlide,
	type StoryDuelSlide,
	type StoryFactSlide,
	type StoryWeekendSlide
} from '$shared/social';
import {
	aspectColours,
	box,
	column,
	CONTENT_WIDTH,
	corners,
	DARK,
	DEEP,
	display,
	emblem,
	figure,
	fitted,
	MARGIN,
	placed,
	picture,
	plain,
	STORY_BOTTOM,
	STORY_TOP,
	storyPage,
	signatureWidth,
	storySignature,
	type Drawing,
	type Site
} from './drawing';
import { decklist, namesOf, rareLegend } from './lists';
import { cardPicture, leaderPicture } from './pictures';

/** Who won an event and with what: the whole list under the name, where there is one. */
export function championStory(slide: StoryChampionSlide, site: Site): Promise<Drawing> {
	return slide.main.length > 0 ? championWithList(slide, site) : championAlone(slide, site);
}

async function championWithList(slide: StoryChampionSlide, site: Site): Promise<Drawing> {
	const { ground, ink } = aspectColours(slide.deck.aspect);
	const facts = [
		namesOf(slide),
		...slide.figures.map(({ value, label }) => (label === 'players' ? `${value} players` : value))
	];
	const factsWidth = CONTENT_WIDTH - FACTS_GAP * (facts.length - 1);
	const factSize = fitted(facts.join(''), factsWidth, 32, 22);
	return storyPage(
		DARK.ground,
		DARK.ink,
		await artAbove(slide.deck, HEAD_ART),
		slantedPanel(HEAD_TOP, HEAD_BOTTOM - HEAD_TOP, ground),
		placed(
			MARGIN,
			HEAD_TOP + SLANT + 10,
			{ flexDirection: 'column', width: CONTENT_WIDTH, gap: 8, color: ink },
			display(fitted(slide.player, CONTENT_WIDTH, 104, 56), slide.player),
			plain(fitted(slide.feat, CONTENT_WIDTH, 36, 28), slide.feat),
			box(
				{ marginTop: 8, gap: FACTS_GAP },
				...facts.map((fact) => plain(factSize, fact, { fontWeight: 700 }))
			)
		),
		placed(
			MARGIN,
			HEAD_BOTTOM + 14,
			{},
			await decklist(slide, STORY_BOTTOM - LOGO_ROOM - HEAD_BOTTOM - 14)
		),
		rareLegend(slide, STORY_BOTTOM),
		storySignature(site, DARK.ink, DARK.ground)
	);
}

async function championAlone(slide: StoryChampionSlide, site: Site): Promise<Drawing> {
	const { ground, ink } = aspectColours(slide.deck.aspect);
	const deck = { value: (slide.deck.leader ?? '').split(',')[0], label: slide.deck.base ?? '' };
	return storyPage(
		ground,
		ink,
		await artAbove(slide.deck, POSTER_ART),
		slantedPanel(POSTER_TOP, STORY_HEIGHT - POSTER_TOP, ground),
		placed(
			MARGIN,
			POSTER_TOP + SLANT + 30,
			{ flexDirection: 'column', width: CONTENT_WIDTH, gap: 16 },
			display(fitted(slide.player, CONTENT_WIDTH, 160, 64), slide.player),
			plain(44, slide.feat),
			box({ gap: 56, marginTop: 24 }, ...[deck, ...slide.figures].map((entry) => figure(entry, 62)))
		),
		storySignature(site, ink, ground)
	);
}

/**
 * Opens the champions of a weekend. All of it is in the middle, because it is also the cover
 * of their highlight, which Instagram cuts to a circle there.
 */
export function weekendStory(slide: StoryWeekendSlide, site: Site): Drawing {
	const centred = { width: SOCIAL_WIDTH, justifyContent: 'center' };
	return storyPage(
		DEEP,
		'#ffffff',
		placed(
			0,
			WEEKEND_TOP,
			{ flexDirection: 'column', width: SOCIAL_WIDTH, gap: 24 },
			plain(56, slide.title, { ...centred, fontWeight: 700 }),
			display(fitted(slide.days, CONTENT_WIDTH, 340, 200), slide.days, {
				...centred,
				letterSpacing: -8
			}),
			display(fitted(slide.month, CONTENT_WIDTH, 130, 70), slide.month, centred)
		),
		placed(
			(SOCIAL_WIDTH - WEEKEND_EMBLEM) / 2,
			WEEKEND_TOP - WEEKEND_EMBLEM,
			{},
			emblem(WEEKEND_EMBLEM)
		),
		storySignature(site, '#ffffff', DEEP)
	);
}

/** Two leaders face to face, the question between them. */
export async function duelStory(slide: StoryDuelSlide, site: Site): Promise<Drawing> {
	const [above, below] = slide.decks;
	const middleEnd = DUEL_MIDDLE + DUEL_BAND;
	const lowerArt = middleEnd + SIDE_HEIGHT - SIDE_SLANT;
	const lowerArtHeight = STORY_HEIGHT - lowerArt;
	return storyPage(
		DARK.ground,
		DARK.ink,
		await artAbove(above, DUEL_MIDDLE - SIDE_HEIGHT + SIDE_SLANT),
		placed(
			0,
			lowerArt,
			{},
			picture(
				await leaderPicture(below, SOCIAL_WIDTH, lowerArtHeight),
				SOCIAL_WIDTH,
				lowerArtHeight
			)
		),
		sideAbove(above, slide.rates[0]),
		placed(
			0,
			DUEL_MIDDLE,
			{ width: SOCIAL_WIDTH, height: DUEL_BAND, alignItems: 'center', paddingLeft: MARGIN },
			column(
				{ gap: 6 },
				display(fitted(slide.title, CONTENT_WIDTH, 84, 50), slide.title),
				plain(32, slide.note, { color: DARK.muted })
			)
		),
		sideBelow(below, slide.rates[1], middleEnd),
		// On a ground of its own: what is under it is a picture.
		placed(0, STORY_BOTTOM - LOGO_ROOM, {
			width: signatureWidth(site) + 24,
			height: SIGNED_HEIGHT,
			backgroundColor: DARK.ground,
			borderTopRightRadius: 24,
			borderBottomRightRadius: 24
		}),
		storySignature(site, DARK.ink, DARK.ground)
	);
}

const sideAbove = (deck: SocialDeck, rate: string) =>
	side(deck, rate, DUEL_MIDDLE - SIDE_HEIGHT, {
		paddingTop: SIDE_SLANT,
		clipPath: corners(
			[0, SIDE_SLANT],
			[SOCIAL_WIDTH, 0],
			[SOCIAL_WIDTH, SIDE_HEIGHT],
			[0, SIDE_HEIGHT]
		)
	});

const sideBelow = (deck: SocialDeck, rate: string, top: number) =>
	side(deck, rate, top, {
		paddingBottom: SIDE_SLANT,
		clipPath: corners(
			[0, 0],
			[SOCIAL_WIDTH, 0],
			[SOCIAL_WIDTH, SIDE_HEIGHT - SIDE_SLANT],
			[0, SIDE_HEIGHT]
		)
	});

/** A deck's name and its share of the matches, on its colour, between its leader and the question. */
function side(
	deck: SocialDeck,
	rate: string,
	top: number,
	shape: { clipPath: string; paddingTop?: number; paddingBottom?: number }
): Drawing {
	const { ground, ink } = aspectColours(deck.aspect);
	return placed(
		0,
		top,
		{
			width: SOCIAL_WIDTH,
			height: SIDE_HEIGHT,
			paddingLeft: MARGIN,
			alignItems: 'center',
			gap: 32,
			backgroundColor: ground,
			color: ink,
			...shape
		},
		display(150, rate, { letterSpacing: -3 }),
		column(
			{ gap: 4 },
			display(fitted(shortName(deck), SIDE_TEXT, 72, 40), shortName(deck)),
			plain(34, deck.base ?? '')
		)
	);
}

/** One card, as large as a phone allows. */
export async function cardStory(slide: StoryCardSlide, site: Site): Promise<Drawing> {
	return storyPage(
		DARK.ground,
		DARK.ink,
		placed(
			MARGIN,
			STORY_TOP,
			{ width: CONTENT_WIDTH },
			display(fitted(slide.title, CONTENT_WIDTH, 116, 64), slide.title)
		),
		placed(
			(SOCIAL_WIDTH - CARD_WIDTH) / 2,
			STORY_TOP + 160,
			{},
			picture(await cardPicture(slide.art, CARD_WIDTH), CARD_WIDTH, CARD_HEIGHT, {
				borderRadius: 32
			})
		),
		placed(
			MARGIN,
			STORY_TOP + 160 + CARD_HEIGHT + 40,
			{ flexDirection: 'column', width: CONTENT_WIDTH, gap: 10 },
			box(
				{ alignItems: 'flex-end', gap: 24 },
				// A long label would otherwise push into the figure.
				display(150, slide.figure.value, { letterSpacing: -3, flexShrink: 0 }),
				plain(46, slide.figure.label, { paddingBottom: 14 })
			),
			plain(34, slide.note, { color: DARK.muted })
		),
		storySignature(site, DARK.ink, DARK.ground)
	);
}

/** One figure, or one name, under the leader it is about. */
export async function factStory(slide: StoryFactSlide, site: Site): Promise<Drawing> {
	const { ground, ink } = aspectColours(slide.deck.aspect);
	return storyPage(
		ground,
		ink,
		await artAbove(slide.deck, POSTER_ART),
		slantedPanel(POSTER_TOP, STORY_HEIGHT - POSTER_TOP, ground),
		placed(
			MARGIN,
			POSTER_TOP + SLANT + 20,
			{ flexDirection: 'column', width: CONTENT_WIDTH, gap: 14 },
			plain(46, slide.title, { fontWeight: 700 }),
			// With room for the tails of a name: the line under it is close.
			display(fitted(slide.value, CONTENT_WIDTH, 230, 80), slide.value, {
				letterSpacing: -3,
				lineHeight: 1.08
			}),
			plain(48, slide.text, { lineHeight: 1.2 }),
			plain(34, slide.note, { marginTop: 8 })
		),
		storySignature(site, ink, ground)
	);
}

const artAbove = async (deck: SocialDeck, height: number) =>
	placed(0, 0, {}, picture(await leaderPicture(deck, SOCIAL_WIDTH, height), SOCIAL_WIDTH, height));

/** The colour of the deck, rising to the right like the panels of a post. */
const slantedPanel = (top: number, height: number, ground: string) =>
	placed(0, top, {
		width: SOCIAL_WIDTH,
		height,
		backgroundColor: ground,
		clipPath: corners([0, SLANT], [SOCIAL_WIDTH, 0], [SOCIAL_WIDTH, height], [0, height])
	});

const shortName = (deck: SocialDeck) => (deck.leader ?? '').split(',')[0];

const SLANT = 80;
/** What the site's name takes at the bottom, with some air above it. */
const LOGO_ROOM = 84;

const FACTS_GAP = 32;
const HEAD_ART = 410;
const HEAD_TOP = 310;
const HEAD_BOTTOM = 630;

const POSTER_ART = 1080;
const POSTER_TOP = 980;

const WEEKEND_TOP = 1010;
const WEEKEND_EMBLEM = 760;

const DUEL_MIDDLE = 850;
const DUEL_BAND = 170;
const SIDE_HEIGHT = 230;
const SIDE_SLANT = 60;
const SIDE_TEXT = 600;
const SIGNED_HEIGHT = 104;

const CARD_WIDTH = 640;
const CARD_HEIGHT = Math.round(CARD_WIDTH / 0.716);
