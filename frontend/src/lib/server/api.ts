import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { DEFAULT_FORMAT } from '$lib/facets.svelte';
import { cookieName, getLocale } from '$lib/paraglide/runtime';
import { describe, ERRORS_URL, plainRoute, recordablePath } from '$lib/usage';
import { encodeListQuery, LIST_QUERY_PARAM } from '$shared/list_query';

/**
 * API reads from a `load`, so the first answer arrives with the document for
 * crawlers and shared links. The Tuyau client cannot run here: it is built on
 * `window.location.origin` and carries the browser's cookies, not this
 * request's. Callers state the shape they expect.
 */

type LoadFetch = typeof globalThis.fetch;

/**
 * Only a document needs its content server-side. On a client-side navigation
 * the load returns nothing and the page fetches for itself (see
 * `createServerSeed`): waiting on the server there delayed every first paint.
 */
export const buildsDocument = (event: { isDataRequest: boolean }): boolean => !event.isDataRequest;

/**
 * A promise a load streams instead of awaiting, for pages with no client-side
 * fetch to fall back on; `{#await}` shows a skeleton until it settles.
 *
 *     const answer = buildsDocument(event) ? await work : deferred(work, empty);
 *
 * It must catch: an unhandled rejection on an unawaited promise kills the
 * server. Not `async` and not branching itself, or it would unwrap the promise
 * and make the load wait after all.
 */
export const deferred = <T>(work: Promise<T>, onFailure: T): Promise<T> =>
	work.catch(() => onFailure);

// Read per call, not at module scope: the `$env/dynamic` modules read during
// the build come back empty. The internal address comes first because a container
// cannot reach a port published on its own host, so the public name fails outright
// whenever this and the proxy share a node.
const base = () => env.INTERNAL_API_URL || publicEnv.PUBLIC_API_URL;

export type ApiOptions = {
	fetch: LoadFetch;
	/** Forwarded so a signed-in reader is served their own view. */
	cookie?: string | null;
	/** Which language the API should answer card names in. */
	locale?: string;
	query?: Record<string, string | undefined>;
	/** For the questions too long for an address: a whole list, for one. */
	body?: unknown;
};

/**
 * Null instead of throwing: an API hiccup should cost the server-rendered copy,
 * not the page. The component then fetches for itself.
 */
export async function apiGet<T>(path: string, options: ApiOptions): Promise<T | null> {
	const url = new URL(`${base()}/api/v1/${path}`);
	for (const [key, value] of Object.entries(options.query ?? {})) {
		if (value !== undefined) url.searchParams.set(key, value);
	}

	const headers: Record<string, string> = {};
	if (options.cookie) headers.cookie = options.cookie;
	if (options.locale) headers['x-locale'] = options.locale;

	const request: RequestInit = { headers };
	if (options.body !== undefined) {
		headers['content-type'] = 'application/json';
		request.method = 'POST';
		request.body = JSON.stringify(options.body);
	}

	try {
		const response = await options.fetch(url.toString(), request);
		if (!response.ok) return null;
		const body = (await response.json()) as { data: T };
		return body.data;
	} catch {
		return null;
	}
}

/**
 * Like apiGet, plus the total from `metadata`: a page seeded without it said
 * "0 cards" until a second page was fetched.
 */
export async function apiPage<T>(
	path: string,
	options: ApiOptions
): Promise<{ data: T[]; total: number } | null> {
	const url = new URL(`${base()}/api/v1/${path}`);
	for (const [key, value] of Object.entries(options.query ?? {})) {
		if (value !== undefined) url.searchParams.set(key, value);
	}

	const headers: Record<string, string> = {};
	if (options.cookie) headers.cookie = options.cookie;
	if (options.locale) headers['x-locale'] = options.locale;

	try {
		const response = await options.fetch(url.toString(), { headers });
		if (!response.ok) return null;
		const body = (await response.json()) as { data: T[]; metadata?: { total?: number } };
		return { data: body.data, total: body.metadata?.total ?? body.data.length };
	} catch {
		return null;
	}
}

/** The cookie the API signs a reader in with; see its cookie_auth_middleware. */
const AUTH_COOKIE = 'access_token';

/** Whether it is worth asking for something only an account has; the API decides the rest. */
export const isSignedIn = (cookies: { get(name: string): string | undefined }) =>
	Boolean(cookies.get(AUTH_COOKIE));

type Facets = { latestSet: string | null };

/**
 * The link's own `q`, else the filter bar's default (newest set, Premier). The
 * stored scope is skipped on purpose: an extra round trip for a first paint the
 * browser replaces, and crawlers and shared-link readers have none.
 */
export async function defaultQuery(url: URL, options: ApiOptions): Promise<string> {
	const asked = url.searchParams.get(LIST_QUERY_PARAM);
	if (asked) return asked;

	const facets = await apiGet<Facets>('tournaments/facets', options);
	const filters = [{ field: 'format', operator: 'eq' as const, value: DEFAULT_FORMAT }];
	if (facets?.latestSet) {
		filters.unshift({ field: 'set', operator: 'eq' as const, value: facets.latestSet });
	}

	return encodeListQuery({ filters, sort: [] });
}

/**
 * Locale: what the paraglide middleware resolved for this request, which
 * accounts for `/it/...` on a first visit with no cookie, else Paraglide's
 * cookie. Not `x-locale`, which only the browser's API client sends.
 */
export function optionsFrom(event: {
	fetch: LoadFetch;
	request: Request;
	cookies: { get(name: string): string | undefined };
}): Omit<ApiOptions, 'query'> {
	return {
		fetch: event.fetch,
		cookie: event.request.headers.get('cookie'),
		locale: getLocale() ?? event.cookies.get(cookieName)
	};
}

/** A page that failed while being drawn, told to the API: this server keeps no log to read. */
export async function reportRenderError(
	error: unknown,
	event: { route: { id: string | null }; url: URL; request: Request }
): Promise<void> {
	const { message, stack } = describe(error);
	const route = plainRoute(event.route.id);
	try {
		await fetch(`${base()}${ERRORS_URL}`, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				'user-agent': event.request.headers.get('user-agent') ?? ''
			},
			body: JSON.stringify({
				source: 'render',
				message: message.slice(0, 2_000),
				stack: stack?.slice(0, 20_000),
				route,
				path: recordablePath(route, event.url.pathname).slice(0, 300)
			}),
			signal: AbortSignal.timeout(5_000)
		});
	} catch {
		// The API may be the very thing that is down; the console has the error already.
	}
}
