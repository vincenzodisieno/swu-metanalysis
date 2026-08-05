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
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return iso;
	return date.toLocaleDateString('en-GB');
}
