import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { DEFAULT_FORMAT } from '$lib/facets.svelte';
import { cookieName, getLocale } from '$lib/paraglide/runtime';
import { encodeListQuery, LIST_QUERY_PARAM } from '$shared/list_query';

/**
 * Reading the API from a `load`, so a page arrives with its content already in
 * it.
 *
 * The Tuyau client cannot do this job: it is built against
 * `window.location.origin`, which does not exist on the server, and it carries
 * the browser's cookie jar rather than this request's. What is lost is the
 * typing, so every caller states the shape it expects and the page component
 * keeps the registry types as the real definition.
 *
 * This exists for one reason: a page whose content is fetched after it mounts
 * is a page a crawler sees empty, and a link somebody shares that previews as a
 * blank shell. Everything the reader can then filter still happens in the
 * browser - the server's job is only to make the first answer arrive with the
 * document.
 */

type LoadFetch = typeof globalThis.fetch;

/**
 * Whether this load is building a document, or only feeding one already open.
 *
 * The two are not the same job. A document has to arrive with its content in
 * it: that is the whole point of loading on the server, and it is what a
 * crawler and a shared link get. A reader who clicks from one section to the
 * next already has the app running, and making them wait for the same round
 * trip before anything is drawn is paying for the server render twice - the
 * page went from appearing instantly, as it did before any of this existed, to
 * appearing between 80 and 230 milliseconds later on a local archive of sixty
 * tournaments, and worse on a real one.
 *
 * So on a client-side navigation the load hands back nothing and the page
 * fetches for itself, which is the path it already has for an API hiccup - see
 * `createServerSeed`. The first paint is immediate and the numbers arrive a
 * moment later, which is the order a reader wants them in.
 *
 * `isDataRequest` is SvelteKit's own answer to the question: it is true only
 * when the router is asking for `__data.json` on behalf of a page that is
 * already on screen.
 */
export const buildsDocument = (event: { isDataRequest: boolean }): boolean => !event.isDataRequest;

/**
 * A promise a load hands over instead of waiting for it.
 *
 * The other half of `buildsDocument`, for the pages whose content *is* the
 * server's answer and which therefore have no client-side path to fall back on:
 * the weekly report, the before-and-after of a ban, an archetype's card tables.
 * Handing back nothing would leave those blank, so the promise itself goes back
 * and the page renders around it - SvelteKit sends the value down the same
 * connection when it settles, and `{#await}` in the markup shows a skeleton
 * until it does. The caller still awaits it when building a document, so a
 * crawler and a shared link get a page complete on arrival:
 *
 *     const answer = buildsDocument(event) ? await work : deferred(work);
 *
 * All this does is catch, which is why it asks for what the page should show
 * instead: an unhandled rejection on a promise nobody has awaited yet takes the
 * server process down. Every one of these is an `apiGet`, which answers null
 * rather than throwing - `onFailure` is for the one that surprises us, and
 * keeping it the same type is what stops every `{#await}` in the app from
 * having to spell out an `undefined` that means the same as the empty answer.
 *
 * Deliberately not a function that does the branch itself. An `async` one would
 * unwrap the promise it returns, hand the caller the settled value, and make
 * the load wait after all - a bug that leaves the page working and only slow,
 * which is the kind nobody notices.
 */
export const deferred = <T>(work: Promise<T>, onFailure: T): Promise<T> =>
	work.catch(() => onFailure);

/**
 * The backend's address on the overlay network, falling back to the public one
 * where nothing sets it. Read per call rather than at module scope: both
 * `$env/dynamic/*` modules resolve at runtime, and touching them while building
 * is what makes them empty.
 */
const base = () => env.INTERNAL_API_URL || publicEnv.PUBLIC_API_URL;

export type ApiOptions = {
	fetch: LoadFetch;
	/** Forwarded so a signed-in reader is served their own view, not a stranger's. */
	cookie?: string | null;
	/** Which language the API should answer card names in. */
	locale?: string;
	query?: Record<string, string | undefined>;
};

/**
 * One GET, parsed, or null.
 *
 * Null rather than a thrown error on purpose: this runs in front of every
 * public page, and an API hiccup should cost the reader the server-rendered
 * copy of the content, not the page. The component falls back to fetching it
 * itself, which is what it did before any of this existed.
 */
export async function apiGet<T>(path: string, options: ApiOptions): Promise<T | null> {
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
		const body = (await response.json()) as { data: T };
		return body.data;
	} catch {
		return null;
	}
}

/**
 * A paginated list's first page and its total, for a page that shows the count.
 *
 * Apart from apiGet because the total lives in `metadata`, beside `data`: a
 * page seeded with sixty rows and no total said "0 cards" until the reader
 * scrolled far enough to fetch a second page.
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

type Facets = { latestSet: string | null };

/**
 * The `q` the first answer is computed for.
 *
 * A link carries its own view, and that one wins - it is the whole point of
 * putting the filters in the URL. Without one, the server has to reproduce what
 * the filter bar seeds itself with, which is the newest set in Premier: a table
 * averaged over every set that ever existed describes no format anyone is
 * playing.
 *
 * The stored scope of a signed-in reader is deliberately not consulted. It
 * would mean a second round trip in front of every page to serve a first paint
 * the browser is about to replace anyway, and the readers this exists for -
 * crawlers, and anyone opening a shared link - have no stored scope at all.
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
 * The three things every public `load` needs from its event, in one call.
 *
 * The locale is read from the cookie Paraglide writes rather than from
 * `x-locale`: that header is set by the browser's own API client and does not
 * exist on a document request. Same source, one step earlier.
 *
 * ...and the locale this request resolved to wins over both, because it is the
 * one that already accounts for the address: `/it/...` is the Italian page by
 * definition, and a reader arriving on it for the first time has no cookie yet.
 * Without it the server rendered the Italian address in English and only the
 * second, client-side read came back translated - which is exactly what a
 * crawler and a shared link never see. `getLocale()` reads what the paraglide
 * middleware resolved for this request in hooks.server.ts, so the answer is the
 * same one the page is being rendered in.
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
