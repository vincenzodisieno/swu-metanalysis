import Infinity_ from '@lucide/svelte/icons/infinity';
import Package from '@lucide/svelte/icons/package';
import Trophy from '@lucide/svelte/icons/trophy';
import type { Format } from '$shared/tournaments';

/**
 * Format is a category, not a magnitude, so it gets an icon and a restrained
 * text tint rather than a filled badge - a saturated chip here would compete
 * with the aspect dots, which are the one thing on these pages that earns a
 * strong hue. See the encoding table in CLAUDE.md.
 */
export const FORMAT_ICON: Record<Format, typeof Trophy> = {
	Premier: Trophy,
	Eternal: Infinity_,
	Limited: Package
};

export const FORMAT_TEXT: Record<Format, string> = {
	Premier: 'text-primary',
	Eternal: 'text-foreground',
	Limited: 'text-muted-foreground'
};

export function formatIcon(format: string): typeof Trophy {
	return FORMAT_ICON[format as Format] ?? Trophy;
}

export function formatText(format: string): string {
	return FORMAT_TEXT[format as Format] ?? 'text-foreground';
}
