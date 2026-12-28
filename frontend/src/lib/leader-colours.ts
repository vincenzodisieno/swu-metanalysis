import { page } from '$app/state';
import { cardKey } from '$shared/cards';
import type { Aspect } from '$shared/star_wars';

/**
 * A deck has two colours, and each has its own mark everywhere on the site: the bar
 * under the face is the leader's, the dot is the base's. While both wore the base's,
 * a week of blue bases painted every deck blue.
 *
 * The API names a leader without its colours, so they come from here: the root layout
 * brings the short list of every leader once, and a component looks its own up.
 */
export type LeaderColours = Record<string, Aspect[]>;

/** The piece of a bar for a leader who has only Heroism or Villainy. */
const NO_COLOUR = null;
type Colour = string | typeof NO_COLOUR;

export type ColouredDeck = { leader: string; aspect?: string | null };

/**
 * The pieces of the bar under a face, one for each colour. On the axes without a leader
 * it is the base's; empty where nobody knows, and then no bar is drawn.
 */
export function barColours({ leader, aspect }: ColouredDeck): Colour[] {
	if (!leader) return aspect ? [aspect] : [];
	const colours = page.data.leaderColours?.[cardKey(leader)];
	if (!colours) return [];
	return colours.length > 0 ? colours : [NO_COLOUR];
}

/** The one colour of a mark that cannot be split: a length, a line of a chart. */
export const deckColour = (deck: ColouredDeck): Colour => barColours(deck)[0] ?? NO_COLOUR;
