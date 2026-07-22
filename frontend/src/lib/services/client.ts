import { createTuyau } from '@tuyau/core/client';
import { registry } from '$api-registry';

/**
 * Fully-typed API client generated from the backend's routes (see
 * adonisrc.ts's generateRegistry hook). Request/response/error shapes
 * come straight from the backend's validators, controllers and
 * transformers - there is nothing to keep in sync by hand.
 *
 * Regenerated whenever the backend dev server runs a route scan
 * (`node ace serve` in backend/). Run it after adding/changing routes.
 *
 * baseUrl is this app's own origin: the browser proxies `/api` to the backend
 * (see vite.config.ts's server.proxy in dev; a real reverse proxy is expected
 * to do the same in production). Same-origin is what makes the backend's
 * httpOnly auth cookie attach automatically, and lets SSR read it back via
 * event.cookies.
 *
 * It must be the *origin*, not an empty/relative string: Tuyau strips the
 * leading slash off each route pattern and hands it to ky as a relative URL.
 * With no prefix the browser would resolve it against the current page path,
 * so `/users/27/edit` would hit `/users/27/api/v1/...` instead of
 * `/api/v1/...`. Anchoring to the origin makes every request root-absolute.
 *
 * Client-side only: don't import this from `.server.ts` files, where there is
 * no browser/proxy to rely on (the fallback keeps module import SSR-safe).
 */
export const api = createTuyau({
	registry,
	baseUrl: typeof window !== 'undefined' ? window.location.origin : '/'
});
