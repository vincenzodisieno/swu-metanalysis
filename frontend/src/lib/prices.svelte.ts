import { page } from '$app/state';
import { money } from '$lib/figures';
import { track } from '$lib/usage';
import {
	choiceForTimeZone,
	DEFAULT_PRICE_CHOICE,
	PRICE_COOKIE,
	readPriceChoice,
	writePriceChoice,
	type PriceChoice
} from '$shared/price_choice';
import {
	PRICE_SOURCE_CURRENCY,
	type Currency,
	type PriceSource,
	type Prices
} from '$shared/prices';

/**
 * Which market the reader takes prices from, and in what money.
 *
 * The API answers with every market at once, each in its own currency, so a change here
 * redraws the page and asks for nothing. Until something is chosen in this tab, the choice is
 * the one the server read from the cookie, or guessed; see the root layout.
 */
let chosen = $state<PriceChoice | null>(null);

const current = (): PriceChoice => chosen ?? page.data.priceChoice ?? DEFAULT_PRICE_CHOICE;

function keep(choice: PriceChoice) {
	chosen = choice;
	document.cookie = `${PRICE_COOKIE}=${writePriceChoice(choice)}; path=/; max-age=${A_YEAR}; samesite=lax`;
}

export const priceState = {
	get source() {
		return current().source;
	},
	get currency() {
		return current().currency;
	},
	choose(change: Partial<PriceChoice>) {
		const next = { ...current(), ...change };
		keep(next);
		track('prices_chosen', { detail: writePriceChoice(next) });
	},
	/** On the first visit: where the reader is, which only the browser knows. */
	settle() {
		const cookies = document.cookie.split('; ');
		const cookie = cookies.find((entry) => entry.startsWith(`${PRICE_COOKIE}=`));
		if (readPriceChoice(cookie?.slice(PRICE_COOKIE.length + 1))) return;
		keep(choiceForTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone));
	}
};

/** The price on the reader's market and in their money; null where that market has none. */
export function priceText(prices: Prices | null | undefined, digits = 2): string | null {
	return marketText(priceState.source, prices?.[priceState.source] ?? null, digits);
}

/** The same for one market, whichever the reader's is. */
export function marketText(source: PriceSource, amount: number | null, digits = 2): string | null {
	if (amount === null) return null;

	const from = PRICE_SOURCE_CURRENCY[source];
	const rates = page.data.rates;
	// Without the day's rates a price stays in the money it was asked for in.
	if (!rates) return money({ amount, currency: from }, digits);

	const to = priceState.currency;
	return money({ amount: (amount / rates[from]) * rates[to], currency: to }, digits);
}

/** Whether what is shown is a conversion, which is worth saying beside it. */
export const isConverted = (): boolean => {
	const own: Currency = PRICE_SOURCE_CURRENCY[priceState.source];
	return Boolean(page.data.rates) && own !== priceState.currency;
};

const A_YEAR = 365 * 24 * 60 * 60;
