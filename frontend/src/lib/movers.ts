import { seriesOf, type TrendDeck, type TrendReport } from '$lib/trend';

export type Mover = {
	leader: string;
	base: string;
	aspect: string;
	/** Points of share gained or lost between the two halves compared. */
	delta: number;
	/** Average share over the recent half. */
	now: number;
	/** The share period by period, for the line beside the figure. */
	shares: (number | null)[];
};

export type Movers = {
	rising: Mover[];
	falling: Mover[];
	/** Weeks averaged on each side; 0 when the scope is too young to compare. */
	weeks: number;
};

/**
 * Who is gaining and who is losing share.
 *
 * Two weeks against the two before them: week on week the list was noise, since a deck
 * whose players skipped one weekend read as a collapse. A set three weeks old has no
 * four finished weeks yet, and there one against one is the best answer available - the
 * page says which of the two it is showing.
 *
 * A deck absent from either half is left out rather than counted as zero: turning up
 * for the first time is not a rise.
 */
export function moversOf(trend: TrendReport | null): Movers {
	const weeks = comparedWeeks(trend?.buckets.length ?? 0);
	if (!trend || weeks === 0) return { rising: [], falling: [], weeks: 0 };

	const moves: Mover[] = [];
	for (const deck of trend.decks) {
		const move = moveOf(deck, trend.buckets, weeks);
		if (move) moves.push(move);
	}
	moves.sort((a, b) => b.delta - a.delta);

	return {
		rising: moves.filter((move) => move.delta > 0),
		falling: moves.filter((move) => move.delta < 0).reverse(),
		weeks
	};
}

function moveOf(deck: TrendDeck, periods: string[], weeks: number): Mover | null {
	const shares = seriesOf(deck, periods, (point) => point.metaPercentage);
	const { now, before } = recentReading(shares, weeks);
	if (now === null || before === null) return null;
	if (Math.max(now, before) < MOVER_FLOOR) return null;
	return {
		leader: deck.leader,
		base: deck.base,
		aspect: deck.aspect,
		delta: now - before,
		now,
		shares
	};
}

/** How many weeks each side of a comparison averages, over a series this long. */
export const comparedWeeks = (periods: number) => Math.min(FULL_WINDOW, Math.floor(periods / 2));

/** The last weeks of a series and the same number before them, each as one average. */
export function recentReading(values: (number | null)[], weeks: number) {
	const recent = values.length - Math.max(1, weeks);
	return {
		now: mean(values.slice(recent)),
		before: weeks === 0 ? null : mean(values.slice(recent - weeks, recent))
	};
}

/** The average of the periods the deck was actually in; null if it was in none. */
function mean(values: (number | null)[]): number | null {
	const present = values.filter((value): value is number => value !== null);
	if (present.length === 0) return null;
	return present.reduce((sum, value) => sum + value, 0) / present.length;
}

const FULL_WINDOW = 2;

/** Points of share below which a swing is one player changing their mind. */
const MOVER_FLOOR = 1;

/** How many decks of the ranking are worth asking for: past these none reaches the floor. */
export const MOVER_CANDIDATES = 80;
