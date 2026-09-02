import { createTuyau } from '@tuyau/core/client';
import { registry } from '$api-registry';
import { getLocale } from '$lib/paraglide/runtime';

/**
 * Every request says which language it wants its cards in.
 *
 * Set per request rather than once at construction: the locale toggle changes
 * it while the page is open, and a header captured at startup would keep asking
 * for the language the reader has just left.
 *
 * The API falls back to `Accept-Language` and then to English when this is
 * missing, so a request made outside the browser is still answered.
 */
export const api = createTuyau({
	registry,
	baseUrl: typeof window !== 'undefined' ? window.location.origin : '/',
	hooks: {
		beforeRequest: [
			(request) => {
				request.headers.set('x-locale', getLocale());
			}
		]
	}
});
