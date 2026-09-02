import { createTuyau } from '@tuyau/core/client';
import { registry } from '$api-registry';
import { getLocale } from '$lib/paraglide/runtime';
import { guestState } from '$lib/guest.svelte';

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
		],
		/*
		 * The guest refusal is answered in one place, the way the API refuses it
		 * in one place: every write is blocked by the same rule, so every page
		 * would otherwise need the same handler for a message that never differs.
		 */
		afterResponse: [
			async (_request, _options, response) => {
				if (response.status !== 403) return response;
				const body = await response
					.clone()
					.json()
					.catch(() => null);
				const code = (body as { errors?: { code?: string }[] } | null)?.errors?.[0]?.code;
				if (code === 'E_GUEST_READONLY') guestState.blocked();
				return response;
			}
		]
	}
});
