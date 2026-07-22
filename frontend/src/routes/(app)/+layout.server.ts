import { redirect } from '@sveltejs/kit';
import { PUBLIC_API_URL } from '$env/static/public';
import type { LayoutServerLoad } from './$types';

/**
 * Real SSR auth guard: runs server-side before any protected page renders,
 * so there's no client-side "Loading…" flash and no route the browser can
 * even briefly render unauthenticated.
 *
 * Calls the backend directly (not through the dev proxy - this is a
 * server-to-server request, no browser involved), forwarding the incoming
 * request's raw Cookie header so the backend's own cookie_auth_middleware
 * verifies it exactly like it would for a direct browser request.
 */
export const load: LayoutServerLoad = async ({ request, fetch }) => {
	const cookie = request.headers.get('cookie');

	const response = await fetch(`${PUBLIC_API_URL}/api/v1/account/profile`, {
		headers: cookie ? { cookie } : {}
	});

	if (!response.ok) {
		redirect(303, '/login');
	}

	const { data } = await response.json();
	return { user: data.user, permissions: data.permissions };
};
