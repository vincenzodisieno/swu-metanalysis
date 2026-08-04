import { BASE_COLOR_MAP, type BaseArchetype, type BaseColor } from '$shared/star_wars';

/**
 * Maps a deck's base to its SWU aspect color.
 *
 * The backend already owns which base belongs to which aspect
 * (BASE_COLOR_MAP in backend/app/constants/star_wars.ts, imported here through
 * the $shared alias) - this only turns that answer into theme classes, so a
 * new base added backend-side colors itself with no frontend change.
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
 * Tinted surface for a base that has no printed card to show. Half the base
 * archetypes are aspect buckets ("Vigilance", "Command Force") rather than card
 * names, so their art is never going to resolve - the aspect colour is the only
 * honest thing to put in that space.
 */
const SURFACE_BY_COLOR: Record<BaseColor, string> = {
	blue: 'bg-aspect-vigilance/15 text-aspect-vigilance',
	green: 'bg-aspect-command/15 text-aspect-command',
	red: 'bg-aspect-aggression/15 text-aspect-aggression',
	yellow: 'bg-aspect-cunning/15 text-aspect-cunning',
	gray: 'bg-aspect-neutral/15 text-aspect-neutral'
};

export function aspectDot(base: string): string {
	return DOT_BY_COLOR[BASE_COLOR_MAP[base as BaseArchetype] ?? 'gray'];
}

export function aspectSurface(base: string): string {
	return SURFACE_BY_COLOR[BASE_COLOR_MAP[base as BaseArchetype] ?? 'gray'];
}
