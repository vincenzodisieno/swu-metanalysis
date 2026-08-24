import { redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import type { LayoutServerLoad } from './$types';

/**
 * Real SSR auth guard: runs server-side before any protected page renders, so
 * there's no client-side "Loading…" flash and no route the browser can even
 * briefly render unauthenticated.
 *
 * Forwards the incoming request's raw Cookie header, so the backend's
 * cookie_auth_middleware verifies it exactly as it would for a direct browser
 * request.
 */
export const load: LayoutServerLoad = async ({ request, fetch }) => {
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
	 *
	 * `dynamic` rather than `static` for the fallback too, and that is the whole
	 * reason the image no longer carries a domain: `$env/static/public` is
	 * substituted when the bundle is compiled, so a public URL had to be known at
	 * build time and was welded into the artifact. It is only ever used by a dev
	 * machine - in the stack INTERNAL_API_URL always wins - so building an image
	 * around it meant one image per deployment for a value production never reads.
	 */
	const apiBase = env.INTERNAL_API_URL || publicEnv.PUBLIC_API_URL;
	const cookie = request.headers.get('cookie');

	const response = await fetch(`${apiBase}/api/v1/account/profile`, {
		headers: cookie ? { cookie } : {}
	});

	if (!response.ok) {
		redirect(303, '/login');
	}

	const { data } = await response.json();
	return { user: data.user, permissions: data.permissions };
};
