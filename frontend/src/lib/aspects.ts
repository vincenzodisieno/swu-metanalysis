import { baseColor, type BaseColor } from '$shared/star_wars';

/**
 * Maps a deck's SWU aspect to its theme classes.
 *
 * The aspect comes from the API, derived from the base card the entry resolved
 * to - so a base printed in a new set colours itself with no change here and
 * no list to maintain. This only turns an aspect into class names.
 *
 * Class strings are spelled out rather than built from the token name because
 * Tailwind scans source text: an interpolated `bg-aspect-${name}` would never
 * be emitted.
 */
const DOT_BY_COLOR: Record<BaseColor, string> = {
	blue: 'bg-aspect-vigilance',
	green: 'bg-aspect-command',
	red: 'bg-aspect-aggression',
	yellow: 'bg-aspect-cunning',
	gray: 'bg-aspect-neutral'
};

/**
 * Tinted surface for a base with no printed card to show. Common bases collapse
 * into aspect buckets ("Vigilance", "Command Force") rather than card names, so
 * their art is never going to resolve - the aspect colour is the only honest
 * thing to put in that space.
 */
const SURFACE_BY_COLOR: Record<BaseColor, string> = {
	blue: 'bg-aspect-vigilance/15 text-aspect-vigilance',
	green: 'bg-aspect-command/15 text-aspect-command',
	red: 'bg-aspect-aggression/15 text-aspect-aggression',
	yellow: 'bg-aspect-cunning/15 text-aspect-cunning',
	gray: 'bg-aspect-neutral/15 text-aspect-neutral'
};

/** Ink, for the marks that inherit their colour through `currentColor`. */
const TEXT_BY_COLOR: Record<BaseColor, string> = {
	blue: 'text-aspect-vigilance',
	green: 'text-aspect-command',
	red: 'text-aspect-aggression',
	yellow: 'text-aspect-cunning',
	gray: 'text-aspect-neutral'
};

export function aspectDot(aspect: string | null | undefined): string {
	return DOT_BY_COLOR[baseColor(aspect) as BaseColor];
}

export function aspectSurface(aspect: string | null | undefined): string {
	return SURFACE_BY_COLOR[baseColor(aspect) as BaseColor];
}

export function aspectText(aspect: string | null | undefined): string {
	return TEXT_BY_COLOR[baseColor(aspect) as BaseColor];
}
