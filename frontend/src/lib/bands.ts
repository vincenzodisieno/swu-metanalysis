import { m } from '$lib/paraglide/messages';
import type { Band } from '$shared/meta';
import { decimal } from '$lib/figures';

/**
 * How sure the site is that a rate beats the field, said the same way on every
 * page that colours one.
 *
 * Green and red used to start two points either side of 50, a fixed line that
 * meant different things on a set with a hundred lists and on one with ten
 * thousand. The interval moves with the evidence: green only where the whole of
 * it clears 50%, red only where the whole of it falls short.
 */
export const BAND_CLASS: Record<Band, string> = {
	above: 'text-success',
	level: 'text-foreground',
	below: 'text-destructive',
	thin: 'text-muted-foreground'
};

export const BAND_LABEL: Record<Band, () => string> = {
	above: m.meta_band_above,
	level: m.meta_band_level,
	below: m.meta_band_below,
	thin: m.meta_band_thin
};

export function intervalClass(interval: [number, number]): string {
	if (interval[0] > 50) return BAND_CLASS.above;
	if (interval[1] < 50) return BAND_CLASS.below;
	return BAND_CLASS.level;
}

export const formatInterval = ([low, high]: [number, number]): string =>
	`${decimal(low)}–${decimal(high)}%`;
