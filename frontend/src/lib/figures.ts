import { getLocale } from '$lib/paraglide/runtime';

/** What stands where a figure would be when there is nothing behind it: not a zero. */
export const NO_FIGURE = '—';

type Missing = null | undefined;

/** "56,9%" to an Italian reader and "56.9%" to an English one. */
export function percent(value: number | Missing, digits = 1): string {
	if (value === null || value === undefined) return NO_FIGURE;
	return `${decimal(value, digits)}%`;
}

/** A difference, always with its sign - except when it rounds to nothing, which has none. */
export function signed(value: number | Missing, digits = 1): string {
	if (value === null || value === undefined) return NO_FIGURE;

	const size = decimal(Math.abs(value), digits);
	if (size === decimal(0, digits)) return size;
	return value > 0 ? `+${size}` : `−${size}`;
}

/**
 * A number with its decimals, in the reader's own notation.
 *
 * `toFixed` always writes a point, and to an Italian reader a point groups thousands:
 * beside "1.289 match" a "1.25×" read as a thousand and more.
 */
export function decimal(value: number, digits = 1): string {
	return decimalFormat(getLocale(), digits).format(value);
}

/** A finishing position: "3°" to an Italian reader and "3rd" to an English one. */
export function place(rank: number | Missing): string {
	if (!rank) return NO_FIGURE;
	if (getLocale() === 'it') return `${rank}°`;
	return `${rank}${ENGLISH_ENDINGS[englishOrdinals.select(rank)]}`;
}

const englishOrdinals = new Intl.PluralRules('en', { type: 'ordinal' });
const ENGLISH_ENDINGS: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' };

export function money(price: { amount: number; currency: string }, digits = 2): string {
	return new Intl.NumberFormat(getLocale(), {
		style: 'currency',
		currency: price.currency,
		minimumFractionDigits: digits,
		maximumFractionDigits: digits
	}).format(price.amount);
}

/** Kept, because building one costs far more than using it and a matrix asks for thousands. */
const formats = new Map<string, Intl.NumberFormat>();

function decimalFormat(locale: string, digits: number): Intl.NumberFormat {
	const key = `${locale}:${digits}`;
	const known = formats.get(key);
	if (known) return known;

	const format = new Intl.NumberFormat(locale, {
		minimumFractionDigits: digits,
		maximumFractionDigits: digits
	});
	formats.set(key, format);
	return format;
}
