import { INCLUSION_BANDS } from '$lib/archetype';
import type { CardType } from '$lib/cards.svelte';
import type { Registry } from '$api-registry/schema';

export type Entry = Registry['entries.entries.show']['types']['response']['data'];
export type Slot = Entry['mainDeck'][number];
export type ArchetypeCards = Registry['meta.meta.deck_cards']['types']['response']['data'];
type ArchetypeCard = ArchetypeCards['cards'][number];

export type ComparedCard = {
	id: number | null;
	name: string;
	type?: CardType;
	art: { front: string; back: string | null } | null;
	/** Lists of the archetype playing it in the main deck, in per cent. */
	share: number;
	/** Copies here, and the count most of the archetype's lists chose. */
	mine: number | null;
	theirs: number | null;
};

export type Comparison = {
	decks: number;
	/** Cards under a third of the archetype's lists play. */
	own: ComparedCard[];
	/** Cards everybody plays, in another number of copies here. */
	copies: ComparedCard[];
	/** Cards four lists in five play and this one does not. */
	missing: ComparedCard[];
};

/**
 * What a list does that its archetype does not, and the other way round.
 *
 * The bands are the archetype page's own, so the two pages cannot disagree about what
 * "usual" means.
 */
export function compareWithArchetype(entry: Entry, archetype: ArchetypeCards): Comparison | null {
	const decks = archetype.baseline.decks;
	if (decks === 0) return null;

	const core = INCLUSION_BANDS[0].min;
	const common = INCLUSION_BANDS[1].min;
	const known = new Map(archetype.cards.map((card) => [card.name, card]));
	const shareOf = (name: string) => ((known.get(name)?.decks ?? 0) / decks) * 100;

	const result: Comparison = { decks, own: [], copies: [], missing: [] };

	for (const slot of entry.mainDeck) {
		const share = shareOf(slot.name);
		const theirs = usualCopies(known.get(slot.name));
		const card = { ...cardOf(slot), share };
		if (share < common) result.own.push({ ...card, mine: null, theirs: null });
		// Below a third of the lists there is no usual count to differ from.
		else if (theirs !== null && theirs !== slot.quantity)
			result.copies.push({ ...card, mine: slot.quantity, theirs });
	}

	const mine = new Set(entry.mainDeck.map((slot) => slot.name));
	for (const { name } of archetype.cards) {
		const share = shareOf(name);
		if (mine.has(name) || share < core) continue;
		result.missing.push({ id: null, name, art: null, share, mine: null, theirs: null });
	}

	result.own.sort((a, b) => a.share - b.share);
	result.copies.sort((a, b) => b.share - a.share);
	result.missing.sort((a, b) => b.share - a.share);
	return result;
}

/**
 * The count most lists chose rather than an average: a card played as a three-of by half
 * the lists and as a one-of by the rest averages to two, which nobody plays.
 */
function usualCopies(card: ArchetypeCard | undefined): number | null {
	let usual: ArchetypeCard['copies'][number] | null = null;
	for (const copy of card?.copies ?? []) {
		if (copy.zone !== 'main') continue;
		if (!usual || copy.decks > usual.decks) usual = copy;
	}
	return usual?.quantity ?? null;
}

/** How many of the archetype's lists keep each card in the sideboard, in per cent. */
export function sideboardShares(archetype: ArchetypeCards): Map<string, number> {
	const shares = new Map<string, number>();
	const decks = archetype.baseline.decks;
	if (decks === 0) return shares;
	for (const card of archetype.cards) {
		const side = card.zones.find((zone) => zone.zone === 'side');
		if (side) shares.set(card.name, (side.decks / decks) * 100);
	}
	return shares;
}

/**
 * What to call a slot: the card it resolved to, in the reader's language, or the list's
 * own text - a decklist registered in French writes French.
 */
export const slotLabel = (slot: Slot): string =>
	slot.card
		? `${slot.card.name}${slot.card.subtitle ? ` | ${slot.card.subtitle}` : ''}`
		: slot.name;

export const slotArt = (slot: Slot) =>
	slot.card ? { front: slot.card.frontArt, back: slot.card.backArt } : null;

const cardOf = (slot: Slot) => ({
	id: slot.card?.id ?? null,
	name: slotLabel(slot),
	type: slot.card?.type as CardType | undefined,
	art: slotArt(slot)
});
