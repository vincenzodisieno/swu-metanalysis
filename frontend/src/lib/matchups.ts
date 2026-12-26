/** From this many matches on, a direct record is read at its full colour. */
export const ENOUGH_MATCHES = 8;

interface Recorded {
	matches: number;
	winPercentage: number;
}

/**
 * Best or worst first, by what was recorded, opening on the matchups somebody has really
 * played: the head of the list would otherwise be a run of 1-0 and 0-1.
 */
export function byRecordedRate(order: 'best' | 'worst') {
	const direction = order === 'best' ? -1 : 1;
	return (a: Recorded, b: Recorded): number => {
		const aProven = a.matches >= ENOUGH_MATCHES;
		const bProven = b.matches >= ENOUGH_MATCHES;
		if (aProven !== bProven) return aProven ? -1 : 1;
		return direction * (a.winPercentage - b.winPercentage) || b.matches - a.matches;
	};
}
