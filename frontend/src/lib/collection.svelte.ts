import { api } from '$lib/services/client';
import { m } from '$lib/paraglide/messages';
import { CARD_LOCALES, type CardLocale } from '$shared/cards';
import type { Registry } from '$api-registry/schema';

export type CollectionEntry =
	Registry['collection.collection.index']['types']['response']['data'][number];
export type LoanEntry = Registry['loans.loans.index']['types']['response']['data'][number];
export type CardOption = Registry['cards.cards.search']['types']['response']['data'][number];
export type PrintingOption = Registry['cards.cards.printings']['types']['response']['data'][number];
export type Counterpart = Registry['loans.loans.counterparts']['types']['response']['data'][number];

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

/** Everybody on the other end of the reader's loans, whoever still has something first. */
export async function loanPeople(): Promise<Counterpart[]> {
	const [result, error] = await api.request('loans.loans.counterparts', {}).safe();
	return error ? [] : result.data;
}

/** What to call them: a member who never gave a name is only somebody with an account. */
export const loanName = (name: string | null): string => name ?? m.loans_somebody();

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

/**
 * Why the API refused, or null where it did not say: it succeeded, or it broke.
 *
 * A form gets a list of errors, one for each field; every other refusal is one message.
 */
export function errorOf(error: unknown): string | null {
	if (!error) return null;
	const { status = 0, response } = error as {
		status?: number;
		response?: { message?: string; errors?: { message: string }[] };
	};
	if (status >= SERVER_ERROR) return null;
	return response?.errors?.[0]?.message ?? response?.message ?? null;
}

const SERVER_ERROR = 500;
const UNPROCESSABLE = 422;

/**
 * Whether the API could make nothing of what it was sent, where trying again is no use.
 *
 * Asked of the status: the page has its own words for it, in the reader's language.
 */
export const couldNotBeRead = (error: unknown): boolean =>
	(error as { status?: number } | null)?.status === UNPROCESSABLE;
