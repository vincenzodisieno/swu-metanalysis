import { resolve } from '$lib/paths';

/**
 * An archetype's identity as an address, and how its cards are grouped.
 *
 * The archetype is derived, never stored - it is a leader label and a base
 * archetype, both of them text. So a page for one needs a way to turn that pair
 * into something short enough to put in a URL and stable enough to keep there,
 * and a way to turn it back.
 */

/**
 * Text as an address fragment.
 *
 * Deliberately lossy: `Cad Bane, Still Faster than You` and
 * `Cad Bane – Still Faster than You` slug the same, and that is wanted, because
 * the punctuation in a card name is not what identifies it. What comes back is
 * matched against the slugs of the archetypes that exist rather than parsed, so
 * losing the punctuation costs nothing and gains an address a person can read
 * aloud.
 *
 * The accents are folded rather than dropped: `Padmé` has to survive as
 * `padme` and not as `padm`.
 */
export function slug(value: string): string {
	return value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/**
 * The pair, as an address.
 *
 * Through `resolve` rather than by concatenation, so the reader's language
 * stays on it and a wrong route name still fails to typecheck.
 */
export const archetypePath = (leader: string, base: string) =>
	resolve('/(site)/(public)/meta/[leader]/[base]', { leader: slug(leader), base: slug(base) });

export const sameArchetype = (
	deck: { leader: string; base: string },
	leaderSlug: string,
	baseSlug: string
) => slug(deck.leader) === leaderSlug && slug(deck.base) === baseSlug;

/**
 * How widely a card is played, in three bands.
 *
 * The thresholds are ours and are shown next to each heading rather than left
 * implicit. They are not swumetastats' 90/50, which is a reasonable pair of
 * numbers with nothing behind it: these are placed where the decisions are.
 *
 * - **Core**: in four lists out of five. Not "all of them" - a deck at 80% is
 *   one somebody has already tried leaving out and put back.
 * - **Common**: between a third and four fifths. The band where a list still
 *   looks like the archetype either way.
 * - **Flexible**: under a third. The slots the archetype does not decide, which
 *   is where a reader's own choice actually lives - and where the with/without
 *   difference has something to compare.
 */
export const INCLUSION_BANDS = [
	{ id: 'core', min: 80 },
	{ id: 'common', min: 33 },
	{ id: 'flex', min: 0 }
] as const;

export type BandId = (typeof INCLUSION_BANDS)[number]['id'];

export function bandOf(inclusion: number): BandId {
	return (INCLUSION_BANDS.find((band) => inclusion >= band.min) ?? INCLUSION_BANDS.at(-1)!).id;
}

/**
 * A leader's name and its subtitle, which arrive joined ("Cad Bane, Still Faster
 * than You"). The name is what a reader looks for in a column; the subtitle only
 * settles which of two leaders of the same character it is.
 */
export function leaderParts(leader: string): { character: string; subtitle: string } {
	return splitName(leader, ', ');
}

/** The same for a card of the deck, which the catalog writes "Finn | Stand and Fight". */
export function cardParts(card: string): { character: string; subtitle: string } {
	return splitName(card, ' | ');
}

function splitName(name: string, separator: string) {
	const cut = name.indexOf(separator);
	if (cut === -1) return { character: name, subtitle: '' };
	return { character: name.slice(0, cut), subtitle: name.slice(cut + separator.length) };
}
