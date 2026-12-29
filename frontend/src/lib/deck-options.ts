import { api } from '$lib/services/client';
import { slug } from '$lib/archetype';

export type DeckOption = { leader: string; base: string; aspect: string; relevance: number };

/** A deck in an address: short, readable, and matched back against the decks that exist. */
export const deckId = (deck: { leader: string; base: string }) =>
	`${slug(deck.leader)}--${slug(deck.base)}`;

const answers: Record<string, Promise<DeckOption[]>> = {};

/**
 * Every deck of a scope, the likeliest to be met first, for the controls that pick one.
 *
 * Asked once per scope and shared: three pages open on the same picker, and the list
 * is the standings' own.
 */
export function deckOptions(q: string): Promise<DeckOption[]> {
	answers[q] ??= fetchDecks(q);
	return answers[q];
}

async function fetchDecks(q: string): Promise<DeckOption[]> {
	const [result, error] = await api
		.request('meta.meta.deck_scores', { query: { q, dimension: 'leaderBase' } })
		.safe();
	if (error) {
		// Not kept: the next picker opened should ask again.
		delete answers[q];
		return [];
	}
	return result.data.map((deck) => ({
		leader: deck.leader,
		base: deck.base,
		aspect: deck.aspect,
		relevance: deck.metaRelevance
	}));
}
