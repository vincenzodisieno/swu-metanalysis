/** Lower case and without accents, so "Pérez" is found by whoever types "perez". */
export const fold = (text: string): string =>
	text
		.toLowerCase()
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '');

/** Whether every word typed is somewhere in the text, in any order. */
export function matchesSearch(text: string, search: string): boolean {
	const words = fold(search).split(/\s+/).filter(Boolean);
	if (words.length === 0) return true;
	const folded = fold(text);
	return words.every((word) => folded.includes(word));
}
