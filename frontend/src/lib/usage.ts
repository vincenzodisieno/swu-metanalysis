import { getLocale } from '$lib/paraglide/runtime';
import type { ErrorSource, UsageEventName } from '$shared/usage';

/**
 * What a page says about itself to the server: that it was opened, what was used on it,
 * and what broke. No cookie, no identifier: the server counts readers by a hash that
 * changes every day (see usage_service.ts), so there is nothing to consent to.
 */
type UsageEvent = { name: UsageEventName; route?: string; path?: string; detail?: string };
type Failure = {
	source: ErrorSource;
	message: string;
	stack?: string;
	route?: string;
	path?: string;
};

export const USAGE_URL = '/api/v1/usage';
export const ERRORS_URL = '/api/v1/usage/errors';

/** Sent a few at a time: a filter clicked six times is one request, not six. */
const FLUSH_MS = 10_000;
const LARGEST_BATCH = 30;
const PHONE_WIDTH = 640;

let queue: UsageEvent[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let arrivedFrom = '';

/** Readers who ask not to be counted are not; the browser sends one of these for them. */
const optedOut = () =>
	navigator.doNotTrack === '1' ||
	(navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

export function track(name: UsageEventName, event: Omit<UsageEvent, 'name'> = {}) {
	if (typeof window === 'undefined') return;
	for (const listener of listeners) listener(name, event.route);
	if (optedOut()) return;
	queue.push({ name, ...event, detail: event.detail?.slice(0, 160) });
	if (queue.length >= LARGEST_BATCH) flush();
	else timer ??= setTimeout(flush, FLUSH_MS);
}

type Listener = (name: UsageEventName, route: string | undefined) => void;
const listeners: Listener[] = [];

/** For what the browser keeps to itself: it hears what is used even where nothing is sent. */
export const whenUsed = (listener: Listener) => listeners.push(listener);

/** A beacon, because the last batch leaves while the page is closing. */
function flush() {
	clearTimeout(timer);
	timer = undefined;
	if (queue.length === 0) return;
	const report = {
		device: window.innerWidth < PHONE_WIDTH ? 'phone' : 'desktop',
		locale: getLocale(),
		referrer: arrivedFrom || undefined,
		events: queue
	};
	queue = [];
	arrivedFrom = '';
	navigator.sendBeacon(USAGE_URL, asJson(report));
}

/** Once, when the site opens: where the reader came from, and the last word on leaving. */
export function startUsage() {
	arrivedFrom = refererHost();
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'hidden') flush();
	});
}

function refererHost(): string {
	try {
		const { host } = new URL(document.referrer);
		return host === window.location.host ? '' : host;
	} catch {
		return '';
	}
}

/** A page in a loop would send the same failure for ever, and a dozen say all there is. */
const MOST_ERRORS = 12;
const reported = new Set<string>();

/**
 * A tab left open across a deploy asks for a file the new version no longer has, in the
 * words of Chromium, Firefox and Safari. The router reloads the page by itself, so it is
 * not a bug, and every deploy would fill the morning report with it.
 */
const OUTLIVED_ITS_VERSION =
	/failed to fetch dynamically imported|error loading dynamically imported|importing a module script failed/i;

export function reportError(error: unknown, route?: string) {
	if (typeof window === 'undefined' || reported.size >= MOST_ERRORS) return;
	const { message, stack } = describe(error);
	if (reported.has(message) || OUTLIVED_ITS_VERSION.test(message)) return;
	reported.add(message);
	const failure: Failure = {
		source: 'browser',
		message: message.slice(0, 2_000),
		stack: stack?.slice(0, 20_000),
		route,
		path: recordablePath(route, window.location.pathname)
	};
	navigator.sendBeacon(ERRORS_URL, asJson(failure));
}

export function describe(error: unknown): { message: string; stack?: string } {
	if (error instanceof Error) {
		return { message: `${error.name}: ${error.message}`, stack: error.stack };
	}
	return { message: typeof error === 'string' ? error : JSON.stringify(error ?? 'unknown') };
}

const asJson = (value: unknown) => new Blob([JSON.stringify(value)], { type: 'application/json' });

/** `/(site)/(public)/meta/[leader]` is the router's name; the groups mean nothing outside it. */
export const plainRoute = (id: string | null | undefined): string =>
	(id ?? '').replace(/\/\([^)]+\)/g, '') || '/';

/** The address as it may be written down: one that carries a token is a key, not a page. */
export const recordablePath = (route: string | undefined, path: string): string =>
	route?.includes('[token]') ? route : path;
