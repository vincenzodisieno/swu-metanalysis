import { api } from '$lib/services/client';
import { CARD_FINISHES, CARD_FINISH_LABELS, type CardFinish } from '$shared/collection';
import { CARD_LOCALES, type CardLocale } from '$shared/cards';
import type { Registry } from '$api-registry/schema';

export type CollectionEntry =
	Registry['collection.collection.index']['types']['response']['data'][number];
export type LoanEntry = Registry['loans.loans.index']['types']['response']['data'][number];
export type CardOption = Registry['cards.cards.search']['types']['response']['data'][number];

export { CARD_FINISHES, CARD_FINISH_LABELS, CARD_LOCALES };
export type { CardFinish, CardLocale };

/**
 * The language a printing is in, written out.
 *
 * Not translated per interface locale on purpose: a French card is a French
 * card whichever language you are reading the site in, and calling it
 * "francese" in one place and "French" in another would make two rows of the
 * same collection look like two different things.
 */
export const LOCALE_LABELS: Record<string, string> = {
	en: 'English',
	it: 'Italiano',
	fr: 'Français',
	de: 'Deutsch',
	es: 'Español'
};

export async function searchCards(search: string): Promise<CardOption[]> {
	const [result, error] = await api
		.request('cards.cards.search', { query: { q: search.trim() } })
		.safe();
	return error ? [] : result.data;
}

/** The first error message an endpoint sent back, or null if it succeeded. */
export function errorOf(error: unknown): string | null {
	if (!error) return null;
	const response = (error as { response?: { errors?: { message: string }[] } }).response;
	return response?.errors?.[0]?.message ?? null;
}
