import { apiGet } from '$lib/server/api';
import type { Registry } from '$api-registry/schema';

type Rates = Registry['prices.prices.rates']['types']['response']['data'];

/**
 * What prices are converted with, held by this process: every page needs them, and they
 * change once a day. Whoever comes when they are old gets the old ones and does not wait.
 */
let rates: Rates = null;
let askedAt = 0;

export async function currencyRates(): Promise<Rates> {
	const isRecent = Date.now() - askedAt < (rates ? RATES_LIFE_MS : RETRY_MS);
	if (isRecent) return rates;

	askedAt = Date.now();
	const renewal = renew();
	return rates ?? renewal;
}

async function renew(): Promise<Rates> {
	rates = (await apiGet<Rates>('prices/rates', { fetch })) ?? rates;
	return rates;
}

const RATES_LIFE_MS = 60 * 60 * 1000;
const RETRY_MS = 60 * 1000;
