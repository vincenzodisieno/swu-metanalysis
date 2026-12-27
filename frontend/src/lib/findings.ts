import type { Movers } from '$lib/movers';
import type { Registry } from '$api-registry/schema';

type DeckScore = Registry['meta.meta.deck_scores']['types']['response']['data'][number];
type Matchup = Registry['meta.meta.deck_matchups']['types']['response']['data'][number];

type Deck = { leader: string; base: string; aspect: string };

export type Finding = Deck &
	(
		| { kind: 'popular'; share: number; metaWin: number }
		| { kind: 'dominant'; share: number; metaWin: number; interval: [number, number] }
		| { kind: 'strongest'; metaWin: number; interval: [number, number]; proven: boolean }
		| { kind: 'counter'; against: Deck; expected: number; matches: number }
		| { kind: 'trap'; rank: number; share: number; metaWin: number }
		| { kind: 'sleeper'; share: number; metaWin: number; matches: number }
		| { kind: 'rising'; delta: number; now: number; weeks: number }
	);

/**
 * What the scope says, in the order somebody preparing for a tournament would ask it:
 * what will I face, what wins, what beats the thing I will face, what to stay away
 * from, what nobody is expecting, what is changing.
 *
 * Each rule reads the figures the full pages show and says nothing where the evidence
 * does not carry it, so a young scope gets three sentences instead of six guesses. Shares
 * are the recent ones: a deck everybody has dropped is not one to prepare for.
 */
export function findingsOf(
	decks: DeckScore[],
	movers: Movers,
	/** How the most played deck does against each opponent. */
	popularMatchups: Matchup[] | null
): Finding[] {
	const known = decks.filter((deck) => deck.leader && deck.base);
	const popular = mostPlayed(known);
	if (!popular) return [];

	const strongest = strongestOf(known);
	const findings: Finding[] = [];
	if (strongest === popular && strongest.band === 'above') {
		findings.push({ ...deckOf(popular), ...dominantFigures(popular), kind: 'dominant' });
	} else {
		findings.push({
			...deckOf(popular),
			kind: 'popular',
			share: popular.recentPercentage,
			metaWin: popular.metaWinPercentage
		});
		if (strongest) {
			findings.push({
				...deckOf(strongest),
				kind: 'strongest',
				metaWin: strongest.metaWinPercentage,
				interval: strongest.metaWinInterval,
				proven: strongest.band === 'above'
			});
		}
	}

	const counter = counterTo(popular, popularMatchups ?? []);
	if (counter) findings.push(counter);

	const sleeper = sleeperOf(known, strongest);
	if (sleeper) findings.push(sleeper);

	const trap = trapOf(known);
	if (trap) findings.push(trap);

	const rising = movers.rising[0];
	if (rising) {
		findings.push({
			...deckOf(rising),
			kind: 'rising',
			delta: rising.delta,
			now: rising.now,
			weeks: movers.weeks
		});
	}
	return findings;
}

function mostPlayed(decks: DeckScore[]): DeckScore | null {
	let best: DeckScore | null = null;
	for (const deck of decks) {
		if (!best || deck.recentPercentage > best.recentPercentage) best = deck;
	}
	return best;
}

/**
 * Ranked by the low end of the interval, not by the rate: the highest rate in any scope
 * belongs to whoever has the fewest matches.
 */
function strongestOf(decks: DeckScore[]): DeckScore | null {
	let best: DeckScore | null = null;
	for (const deck of decks) {
		if (deck.band === 'thin' || deck.recentPercentage < COMMON_SHARE) continue;
		if (!best || deck.metaWinInterval[0] > best.metaWinInterval[0]) best = deck;
	}
	return best;
}

function dominantFigures(deck: DeckScore) {
	return {
		share: deck.recentPercentage,
		metaWin: deck.metaWinPercentage,
		interval: deck.metaWinInterval
	};
}

/** The opponent the most played deck is expected to lose to, among decks one could bring. */
function counterTo(popular: DeckScore, matchups: Matchup[]): Finding | null {
	let worst: Matchup | null = null;
	for (const matchup of matchups) {
		if (!matchup.leader || !matchup.base) continue;
		if (matchup.matches < COUNTER_MATCHES || matchup.expected >= COUNTER_CEILING) continue;
		if (!worst || matchup.expected < worst.expected) worst = matchup;
	}
	if (!worst) return null;
	return {
		...deckOf(worst),
		kind: 'counter',
		against: deckOf(popular),
		expected: 100 - worst.expected,
		matches: worst.matches
	};
}

function sleeperOf(decks: DeckScore[], strongest: DeckScore | null): Finding | null {
	let best: DeckScore | null = null;
	for (const deck of decks) {
		if (deck === strongest || deck.band !== 'above') continue;
		if (deck.recentPercentage >= SLEEPER_SHARE) continue;
		if (!best || deck.metaWinInterval[0] > best.metaWinInterval[0]) best = deck;
	}
	if (!best) return null;
	return {
		...deckOf(best),
		kind: 'sleeper',
		share: best.recentPercentage,
		metaWin: best.metaWinPercentage,
		matches: best.totalMatches
	};
}

/** Among the most played, the one doing worst - only where it really is under even. */
function trapOf(decks: DeckScore[]): Finding | null {
	const played = [...decks].sort((a, b) => b.recentPercentage - a.recentPercentage);
	let worst: { deck: DeckScore; rank: number } | null = null;
	for (const [index, deck] of played.slice(0, TRAP_AMONG).entries()) {
		if (deck.band === 'thin' || deck.metaWinPercentage >= TRAP_CEILING) continue;
		if (!worst || deck.metaWinPercentage < worst.deck.metaWinPercentage) {
			worst = { deck, rank: index + 1 };
		}
	}
	if (!worst) return null;
	return {
		...deckOf(worst.deck),
		kind: 'trap',
		rank: worst.rank,
		share: worst.deck.recentPercentage,
		metaWin: worst.deck.metaWinPercentage
	};
}

const deckOf = ({ leader, base, aspect }: Deck): Deck => ({ leader, base, aspect });

/** Share under which a deck is somebody's own project rather than part of the field. */
const COMMON_SHARE = 1;
const SLEEPER_SHARE = 2;
const TRAP_AMONG = 10;
const TRAP_CEILING = 49.5;
const COUNTER_MATCHES = 8;
const COUNTER_CEILING = 49;
