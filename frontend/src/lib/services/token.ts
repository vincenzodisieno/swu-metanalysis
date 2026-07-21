import { browser } from '$app/environment';

const STORAGE_KEY = 'rex_auth_token';

export function getToken(): string | null {
	if (!browser) return null;
	return localStorage.getItem(STORAGE_KEY);
}

export function setToken(token: string) {
	if (!browser) return;
	localStorage.setItem(STORAGE_KEY, token);
}

export function clearToken() {
	if (!browser) return;
	localStorage.removeItem(STORAGE_KEY);
}
