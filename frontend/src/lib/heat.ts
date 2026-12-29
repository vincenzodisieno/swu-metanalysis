import { ENOUGH_MATCHES } from '$lib/matchups';

/**
 * A win rate as a tint: green above fifty, red below, stronger the further it is.
 *
 * Meant for estimates that already account for how few matches they rest on: a cell
 * nobody has played much sits near its deck's own rate, so it stays pale by itself and
 * needs no threshold deciding whether it deserves a colour.
 */
export function heatStyle(percentage: number): string {
	const gap = percentage - 50;
	if (Math.abs(gap) < 0.5) return '';
	const token = gap > 0 ? '--color-success' : '--color-destructive';
	const strength = Math.min(Math.abs(gap) / FULL_TINT_AT, 1) * MAX_TINT;
	return `background-color: color-mix(in oklab, var(${token}) ${strength.toFixed(1)}%, transparent)`;
}

/**
 * A recorded rate as a tint: the colour says what the figure says, and how strong it is
 * says how many matches there are. 0-1 stays a pale red, 3-7 is a red to go and train for.
 * Nothing where no game was decided.
 */
export function recordedHeatStyle(percentage: number | null, matches: number): string {
	if (percentage === null) return '';
	const trust = Math.min(matches / ENOUGH_MATCHES, 1);
	return heatStyle(50 + (percentage - 50) * trust);
}

/**
 * A count or a share as a tint, against the biggest one beside it.
 *
 * On the square root: one deck at ten per cent would otherwise leave everything under two
 * the same blank.
 */
export function volumeStyle(value: number, peak: number): string {
	if (value <= 0 || peak <= 0) return '';
	const strength = Math.sqrt(value / peak) * MAX_TINT;
	return `background-color: color-mix(in oklab, var(--color-primary) ${strength.toFixed(1)}%, transparent)`;
}

/** Points away from even at which the tint stops deepening: 59% of the games is close to two matches in three. */
const FULL_TINT_AT = 9;
/** Past this the figure printed on the tint stops being readable. */
const MAX_TINT = 52;
