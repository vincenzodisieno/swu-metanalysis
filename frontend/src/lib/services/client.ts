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
 * baseUrl is relative on purpose: the browser talks to this app's own
 * origin, which proxies `/api` to the backend (see vite.config.ts's
 * server.proxy in dev; a real reverse proxy is expected to do the same in
 * production). That's what makes the backend's httpOnly auth cookie
 * same-origin - the browser attaches it automatically, and SSR can read it
 * back via event.cookies. Client-side only: don't import this from
 * `.server.ts` files, where there is no browser/proxy to rely on.
 */
export const api = createTuyau({
	registry,
	baseUrl: ''
});
