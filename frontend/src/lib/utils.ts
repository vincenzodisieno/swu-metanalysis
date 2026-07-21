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
