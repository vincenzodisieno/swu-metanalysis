import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { m } from '$lib/paraglide/messages';
import { organization, website } from '$lib/server/structured-data';
import type { LayoutServerLoad } from './$types';

/**
 * Who is reading, asked once for the whole app and answered before anything
 * renders.
 *
 * It does not redirect. Most of this app describes the game rather than a
 * person, and those pages are open — a reader who has to sign in to see the
 * meta is a reader who leaves, and a crawler that gets a login form indexes a
 * login form. The two groups that do need an account carry their own guard:
 * see `(site)/(admin)/+layout.server.ts`.
 *
 * Anonymous is a normal answer, not a failure, so it comes back as `user: null`
 * rather than as a thrown redirect. Everything downstream is written for that:
 * the header shows *Log in* where it would show the account's own entries, and
 * the stored scope is simply not fetched.
 *
 * Forwards the incoming request's raw Cookie header, so the backend's
 * cookie_auth_middleware verifies it exactly as it would for a direct browser
 * request.
 */
export const load: LayoutServerLoad = async ({ request, fetch, url }) => {
	/**
	 * The backend's address on the overlay network, falling back to the public one
	 * where nothing sets it - a dev machine, mainly.
	 *
	 * This is server-to-server: no browser is involved, so there is nothing to gain
	 * from leaving the cluster. Going out to the public name means DNS, a round
	 * trip over the internet, a TLS handshake and back in through the proxy, for a
	 * request that has a container two hops away.
	 *
	 * It also breaks outright when the frontend and the reverse proxy land on the
	 * same node: `userland-proxy` is off, so a container cannot reach a port
	 * published on its own host. Today they sit on different machines and it works
	 * by luck, which is not a property to depend on.
	 *
	 * Read inside the handler rather than at module scope: both `$env/dynamic/*`
	 * modules are resolved at runtime, and touching them while building is what
	 * makes them empty.
	 */
	const apiBase = env.INTERNAL_API_URL || publicEnv.PUBLIC_API_URL;
	const cookie = request.headers.get('cookie');

	// True of every page, so it is stated once here rather than repeated by each
	// of them.
	const siteJsonLd = [
		organization(url.origin, m.app_name()),
		website(url.origin, m.app_name(), m.seo_default_description())
	];

	// No cookie, no question to ask: an anonymous visitor is the common case on
	// the public pages, and a round trip that can only answer 401 is a round trip
	// in front of every one of them.
	if (!cookie) return { user: null, permissions: [], siteJsonLd };

	const response = await fetch(`${apiBase}/api/v1/account/profile`, { headers: { cookie } });

	if (!response.ok) return { user: null, permissions: [], siteJsonLd };

	const { data } = await response.json();
	return { user: data.user, permissions: data.permissions, siteJsonLd };
};
