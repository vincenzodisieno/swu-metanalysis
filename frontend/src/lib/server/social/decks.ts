import { cardKey } from '$shared/cards';
import type { SocialDeck } from '$shared/social';
import { leaderColours } from '$lib/server/art';
import {
	aspectColours,
	box,
	column,
	DARK,
	display,
	picture,
	placed,
	plain,
	type Drawing
} from './drawing';
import { leaderPicture } from './pictures';

/**
 * A deck in a picture, coloured as on the site: what is under or around the leader is the
 * leader's colour, the dot is the base's. See $lib/leader-colours.
 */
type Deck = Pick<SocialDeck, 'leader' | 'aspect'>;

/** The ground a deck is written on, and the ink that reads on it. */
export const deckColours = async (deck: Deck) => aspectColours((await coloursOf(deck))[0]);

/** The leader's face over the bar of their colours, the base's dot in the corner. */
export async function deckFace(deck: SocialDeck, width: number, height: number): Promise<Drawing> {
	const [face, colours] = await Promise.all([leaderPicture(deck, width, height), coloursOf(deck)]);
	return box(
		{
			width,
			height,
			borderRadius: 12,
			overflow: 'hidden',
			position: 'relative',
			backgroundColor: DARK.raised
		},
		picture(face, width, height),
		placed(
			0,
			height - BAR,
			{ width, height: BAR },
			...colours.map((colour) =>
				box({
					width: width / colours.length,
					height: BAR,
					backgroundColor: aspectColours(colour).ground
				})
			)
		),
		deck.leader ? placed(width - DOT - 8, 8, {}, dotOf(deck, DOT, DARK.ground)) : null
	);
}

/** The leader's name over the base's, the way the other figures of a poster are written. */
export const deckFigure = (deck: SocialDeck, size: number, ink: string): Drawing =>
	column({ gap: 4 }, display(size, shortName(deck)), baseName(deck, size * 0.44, ink));

export const baseName = (deck: SocialDeck, size: number, ink: string): Drawing =>
	box(
		{ alignItems: 'center', gap: size * 0.3 },
		deck.base ? dotOf(deck, size * 0.62, ink) : null,
		plain(size, deck.base ?? '')
	);

export const shortName = ({ leader }: Deck) => (leader ?? '').split(',')[0];

/** Ringed, because it may lie on its own colour. */
const dotOf = ({ aspect }: Deck, side: number, ring: string) =>
	box({
		width: side,
		height: side,
		borderRadius: side / 2,
		border: `${Math.max(3, Math.round(side * 0.14))}px solid ${ring}`,
		backgroundColor: aspectColours(aspect).ground
	});

/** The base's where no list says who the leader was. */
async function coloursOf({ leader, aspect }: Deck): Promise<string[]> {
	if (!leader) return [aspect];
	const colours = (await leaderColours())[cardKey(leader)] ?? [];
	return colours.length > 0 ? colours : [NO_COLOUR];
}

const NO_COLOUR = '';
const BAR = 10;
const DOT = 24;
