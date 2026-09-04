import { resolve as kitResolve } from '$app/paths';
import { localizeHref } from '$lib/paraglide/runtime';

/**
 * SvelteKit's `resolve`, with the reader's language kept on the address.
 *
 * Imported instead of `$app/paths` everywhere in this app, and that is the
 * whole trick: the locale now lives in the URL - `/meta` is English, `/it/meta`
 * Italian - so a link written as the bare route would drop the prefix and hand
 * the reader an address in the wrong language. Wrapping the one function every
 * link already goes through fixes all of them at once, instead of asking
 * whoever writes the next link to remember.
 *
 * The cast keeps `resolve`'s own overloads, which is what makes a wrong route
 * name or a missing parameter still fail to typecheck.
 */
export const resolve = ((...args: Parameters<typeof kitResolve>) =>
	localizeHref(kitResolve(...args))) as typeof kitResolve;
