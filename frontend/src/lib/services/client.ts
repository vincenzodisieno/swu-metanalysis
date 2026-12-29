import { createTuyau } from '@tuyau/core/client';
import type { ErrorOf, RequestArgs, ResponseOf, SchemaEndpoint } from '@tuyau/core/types';
import { version } from '$app/environment';
import { registry } from '$api-registry';
import { getLocale } from '$lib/paraglide/runtime';
import { guestState } from '$lib/guest.svelte';

type Routes = (typeof registry)['routes'];
type RouteName = Extract<keyof Routes, string>;

/*
 * The arguments of one route at a time.
 *
 * Tuyau spells them as an intersection over the whole registry, and to expand
 * it TypeScript multiplies the shapes of the params, queries and bodies of
 * every route: past a hundred routes that is more than 100,000 combinations and
 * a call with an empty argument no longer compiles. The conditional makes it
 * walk the routes one by one instead.
 */
type ArgumentsOf<Endpoint> = Endpoint extends SchemaEndpoint ? RequestArgs<Endpoint> : never;

interface ApiClient {
	request<Name extends RouteName>(
		name: Name,
		args: ArgumentsOf<Routes[Name]>
	): Promise<ResponseOf<Routes[Name]>> & {
		safe(): Promise<
			[data: ResponseOf<Routes[Name]>, error: null] | [data: null, error: ErrorOf<Routes[Name]>]
		>;
	};
}

/**
 * Every request says which language it wants its cards in.
 *
 * Set per request rather than once at construction: the locale toggle changes
 * it while the page is open, and a header captured at startup would keep asking
 * for the language the reader has just left.
 *
 * The API falls back to `Accept-Language` and then to English when this is
 * missing, so a request made outside the browser is still answered.
 *
 * It says which version of the site is asking too. A browser keeps a public answer for a
 * few minutes and reuses it only for the same headers (see public_cache_middleware), so a
 * page opened right after a release does not read an answer written for the one before.
 */
const client: unknown = createTuyau({
	registry,
	baseUrl: typeof window !== 'undefined' ? window.location.origin : '/',
	hooks: {
		beforeRequest: [
			(request) => {
				request.headers.set('x-locale', getLocale());
				request.headers.set('x-site-version', version);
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

export const api = client as ApiClient;
