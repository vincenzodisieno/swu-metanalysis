/** The chance of each number of match wins over a day of rounds, none to all of them. */
export function winDistribution(winPercentage: number, rounds: number): number[] {
	const win = winPercentage / 100;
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

/** The chance of at least this many wins. */
export const atLeast = (chances: number[], wins: number): number =>
	chances.slice(wins).reduce((sum, chance) => sum + chance, 0);
