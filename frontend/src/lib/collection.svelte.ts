import { api } from '$lib/services/client';
import { m } from '$lib/paraglide/messages';
import { CARD_LOCALES, type CardLocale } from '$shared/cards';
import type { Registry } from '$api-registry/schema';

export type CollectionEntry =
	Registry['collection.collection.index']['types']['response']['data'][number];
export type LoanEntry = Registry['loans.loans.index']['types']['response']['data'][number];
export type CardOption = Registry['cards.cards.search']['types']['response']['data'][number];
export type PrintingOption = Registry['cards.cards.printings']['types']['response']['data'][number];
export type PersonOption = Registry['loans.loans.people']['types']['response']['data'][number];

export { CARD_LOCALES };
export type { CardLocale };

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

/** What a copy can be recorded in: no language first, because that is the default. */
export const COPY_LOCALES: readonly (CardLocale | null)[] = [null, ...CARD_LOCALES];

/** The language of a copy as a label, or what to call a copy recorded in none. */
export const copyLocaleLabel = (locale: string | null): string =>
	locale ? (LOCALE_LABELS[locale] ?? locale) : m.collection_locale_none();

export async function searchCards(search: string): Promise<CardOption[]> {
	const [result, error] = await api
		.request('cards.cards.search', { query: { q: search.trim() } })
		.safe();
	return error ? [] : result.data;
}

export async function printingsOf(cardId: number): Promise<PrintingOption[]> {
	const [result, error] = await api
		.request('cards.cards.printings', { params: { id: String(cardId) } })
		.safe();
	return error ? [] : result.data;
}

export async function people(): Promise<PersonOption[]> {
	const [result, error] = await api.request('loans.loans.people', {}).safe();
	return error ? [] : result.data;
}

/**
 * What tells one printing from another, in one line.
 *
 * The publisher's own word for the finish, then where it came from: `Weekly
 * Play · PRM 1` is a tournament promo and `Standard · SOR 42` is the copy out
 * of a booster, and a collector who owns one and not the other needs to see
 * which is which before they click.
 */
export function printingLabel(printing: PrintingOption): string {
	return `${printing.variantType} · ${printing.set} ${printing.number}`;
}

/** The first error message an endpoint sent back, or null if it succeeded. */
export function errorOf(error: unknown): string | null {
	if (!error) return null;
	const response = (error as { response?: { errors?: { message: string }[] } }).response;
	return response?.errors?.[0]?.message ?? null;
}

const UNPROCESSABLE = 422;

/**
 * Whether the API could make nothing of what it was sent, where trying again is no use.
 *
 * Asked of the status: these refusals carry a bare message and no list of errors, so
 * `errorOf` finds nothing in them and the reader was told to try again.
 */
export const couldNotBeRead = (error: unknown): boolean =>
	(error as { status?: number } | null)?.status === UNPROCESSABLE;
