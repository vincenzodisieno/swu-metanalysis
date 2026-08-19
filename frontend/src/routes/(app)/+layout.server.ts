import { redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { PUBLIC_API_URL } from '$env/static/public';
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
	 * Read inside the handler rather than at module scope: `$env/dynamic/private`
	 * is resolved at runtime, and touching it while building is what makes it
	 * empty.
	 */
	const apiBase = env.INTERNAL_API_URL || PUBLIC_API_URL;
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
