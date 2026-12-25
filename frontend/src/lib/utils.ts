import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getLocale } from '$lib/paraglide/runtime';

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

export function debounce<Args extends unknown[]>(fn: (...args: Args) => void, delayMs: number) {
	let timeout: ReturnType<typeof setTimeout>;
	return (...args: Args) => {
		clearTimeout(timeout);
		timeout = setTimeout(() => fn(...args), delayMs);
	};
}

/**
 * dd/mm/yyyy, regardless of the browser's own locale - the data is Star Wars:
 * Unlimited tournament results, not something that should shift format for a
 * reader in a different country. en-GB happens to already format that way.
 */
export function formatDate(iso: string | null | undefined): string {
	if (!iso) return '—';
	// Split rather than parsed: a tournament happens on a day, and handing
	// "2026-05-16" to Date reads it as midnight UTC, which a browser west of it
	// then renders as the 15th - the same day the reader would type into the
	// date filter and not find it under.
	const [day] = iso.split('T');
	const parts = day.split('-');
	if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return iso;
	return date.toLocaleDateString('en-GB');
}

/**
 * A timestamp, in the reader's own locale.
 *
 * Separate from formatDate because this one really is an instant: a job ran at
 * a moment in time, and stripping the clock off it would hide whether two runs
 * were a minute or a day apart.
 */
export function formatDateTime(value: string | Date | null | undefined, locale?: string): string {
	if (!value) return '\u2014';
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return String(value);
	return date.toLocaleString(locale, {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	});
}

/** Thousands separated the way the reader's language does it. */
export function formatCount(value: number): string {
	// `useGrouping: 'always'` because Italian leaves four-digit numbers bare otherwise.
	return new Intl.NumberFormat(getLocale(), { useGrouping: 'always' }).format(value);
}

/** "sab", for a calendar day; read in UTC on both sides so that no zone moves it. */
export function formatWeekday(iso: string): string {
	return new Intl.DateTimeFormat(getLocale(), { weekday: 'short', timeZone: 'UTC' }).format(
		new Date(`${iso.slice(0, 10)}T00:00:00Z`)
	);
}

/**
 * An archetype written out: the leader, then the base it is played on.
 *
 * One separator, declared once, because there were three - an em dash in the
 * meta picker, a pipe in the matchups picker, a middle dot in a decklist run -
 * for the same pair of names. A reader comparing two pages had no way to tell
 * whether they were looking at the same thing written differently or at two
 * different things.
 */
export function deckLabel(leader: string, base: string): string {
	return `${leader} \u00b7 ${base}`;
}
