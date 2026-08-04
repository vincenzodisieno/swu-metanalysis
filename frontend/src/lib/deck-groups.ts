/**
 * How a decklist is broken up for reading.
 *
 * Mirrors what the SWU deck sites do: units first and split by arena, then
 * events, then upgrades, each ordered by cost and then name. Cost order is the
 * one that matters - it is how a curve is read - so it comes before the
 * alphabet, and cards the catalog does not know sink to the bottom rather than
 * pretending to cost zero.
 */
export type GroupKey = 'ground' | 'space' | 'event' | 'upgrade' | 'other';

export const GROUP_ORDER: GroupKey[] = ['ground', 'space', 'event', 'upgrade', 'other'];

type MinimalCard = {
	type?: string | null;
	arenas?: string[] | null;
} | null;

export function groupOf(card: MinimalCard): GroupKey {
	const type = (card?.type ?? '').toLowerCase();
	if (type === 'event') return 'event';
	if (type === 'upgrade') return 'upgrade';
	if (type === 'unit') {
		const arenas = (card?.arenas ?? []).map((a) => a.toLowerCase());
		if (arenas.includes('space')) return 'space';
		if (arenas.includes('ground')) return 'ground';
	}
	return 'other';
}

export function compareCards<T extends { name: string; card: { cost?: number | null } | null }>(
	a: T,
	b: T
): number {
	const costA = a.card?.cost ?? Number.MAX_SAFE_INTEGER;
	const costB = b.card?.cost ?? Number.MAX_SAFE_INTEGER;
	return costA - costB || a.name.localeCompare(b.name);
}
