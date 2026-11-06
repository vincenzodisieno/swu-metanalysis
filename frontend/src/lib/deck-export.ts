/**
 * A decklist leaving the site: as swudb's JSON, as plain text, or as a file.
 *
 * swudb's JSON is the format deck tools import, so it is what a "copy" button
 * hands over first. The text is the same list in the shape people paste into a
 * chat: section headings, then a count and a name per line, in English, because
 * that is the spelling the sites on the other end match against.
 */

export type ExportSlot = { name: string; quantity: number };

export type ExportDeck = {
	leader: string | null;
	base: string | null;
	main: ExportSlot[];
	side: ExportSlot[];
};

export function deckText(deck: ExportDeck): string {
	const block = (title: string, slots: ExportSlot[]) =>
		slots.length === 0 ? [] : [title, ...slots.map((slot) => `${slot.quantity} ${slot.name}`), ''];

	return [
		...(deck.leader ? ['Leader', `1 ${deck.leader}`, ''] : []),
		...(deck.base ? ['Base', `1 ${deck.base}`, ''] : []),
		...block('Deck', deck.main),
		...block('Sideboard', deck.side)
	]
		.join('\n')
		.trim();
}

/** False where the browser refuses, which the caller says rather than pretends. */
export async function copyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return false;
	}
}

export function downloadJson(filename: string, value: unknown): void {
	const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = filename;
	link.click();
	URL.revokeObjectURL(url);
}

/** A filename out of a deck's name, kept to what every filesystem accepts. */
export const fileSlug = (value: string) =>
	value
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.replace(/[^a-z0-9]+/gi, '-')
		.replace(/^-|-$/g, '')
		.toLowerCase() || 'deck';
