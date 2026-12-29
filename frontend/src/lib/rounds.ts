import { matchRateFor } from '$shared/rates';

/**
 * The chance of each number of match wins over a day of rounds, none to all of them, for a
 * deck that wins this share of its games.
 */
export function winDistribution(winPercentage: number, rounds: number): number[] {
	const win = matchRateFor(winPercentage / 100);
	let chances = [1];
	for (let round = 0; round < rounds; round++) {
		const next = new Array<number>(chances.length + 1).fill(0);
		for (const [wins, chance] of chances.entries()) {
			next[wins] += chance * (1 - win);
			next[wins + 1] += chance * win;
		}
		chances = next;
	}
	return chances;
}

/** How many wins a day like that ends on, on average. */
export const averageWins = (chances: number[]): number =>
	chances.reduce((sum, chance, wins) => sum + chance * wins, 0);

/** The chance of at least this many wins. */
export const atLeast = (chances: number[], wins: number): number =>
	chances.slice(wins).reduce((sum, chance) => sum + chance, 0);
