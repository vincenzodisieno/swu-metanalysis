/**
 * How much evidence a number needs before it is worth reading, measured from
 * the numbers around it rather than picked.
 *
 * A fixed cut - "grey it out under six matches" - answers a different question
 * depending on the scope it lands in: six is a whole matchup's worth of
 * evidence in a set that has just released and a rounding error after three
 * months of results. Worse, it does not move when the reader filters: narrowing
 * to the decks that made a top 8 leaves every row under the constant, and the
 * whole table greys out at once, which reads as "no data" rather than "this is
 * the data you asked for".
 *
 * sqrt of the average, because that is the rate at which the error on a rate
 * shrinks: quartering the evidence doubles the uncertainty. `floor` is a
 * pavement against a scope so thin that the rule would clear a single match,
 * not a threshold in its own right.
 */
export function confidenceFloor(samples: number[], floor = 1): number {
	const counted = samples.filter((sample) => sample > 0);
	if (counted.length === 0) return floor;
	const mean = counted.reduce((sum, sample) => sum + sample, 0) / counted.length;
	return Math.max(floor, Math.round(Math.sqrt(mean)));
}

/**
 * The one way the product says "there is not enough here to read".
 *
 * Three pages had grown their own version of this - the meta table's conversion
 * column, the matchup matrix and the archetype's card tables - and while they
 * happened to agree on the colour, nothing held them there. The rule and its
 * appearance belong together: a reader who learns what grey means on one page
 * has learnt it for the site.
 */
export const WEAK_CLASS = 'text-muted-foreground';

export const weakClass = (sample: number, floor: number): string =>
	sample < floor ? WEAK_CLASS : '';
