import type { ClientInit, HandleClientError } from '@sveltejs/kit';
import { page } from '$app/state';
import { plainRoute, reportError, startUsage } from '$lib/usage';

/** What fails outside a load or a render never reaches SvelteKit's own hook. */
export const init: ClientInit = () => {
	startUsage();
	const route = () => plainRoute(page.route.id);
	window.addEventListener('error', (event) => reportError(event.error ?? event.message, route()));
	window.addEventListener('unhandledrejection', (event) => reportError(event.reason, route()));
};

export const handleError: HandleClientError = ({ error, event, status, message }) => {
	if (status !== 404) reportError(error, plainRoute(event.route.id));
	return { message };
};
