import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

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
