import { goto, invalidateAll } from '$app/navigation';
import { resolve } from '$lib/paths';
import { api } from '$lib/services/client';
import type { Registry } from '$api-registry/schema';

type ProfileData = Registry['profile.auth.profile']['types']['response']['data'];
export type AuthUser = ProfileData['user'] & { permissions: ProfileData['permissions'] };

/**
 * Who is reading, as the rest of the app asks it.
 *
 * Seeded from the root layout's server load rather than fetched here: the
 * server has already asked the API on this request, and asking again from the
 * browser meant a second round trip that answered 401 in front of every public
 * page. `hydrate` is therefore the only way in for the initial state, and
 * `setSession` the only way in for a session that begins mid-visit - signing in
 * or coming in as a guest.
 *
 * `initializing` stays true until one of the two has been called, and it is what
 * keeps a caller from mistaking "not asked yet" for "nobody is signed in" -
 * ScopeState turns on exactly that distinction.
 */
function createAuthState() {
	let user = $state<AuthUser | null>(null);
	let initializing = $state(true);

	return {
		get user() {
			return user;
		},
		get isAuthenticated() {
			return user !== null;
		},
		/** True until the session is known either way; not "a request is in flight". */
		get initializing() {
			return initializing;
		},
		/**
		 * The answer the server already had. Null is an answer: an anonymous
		 * visitor is the ordinary case on the public pages, not a failure.
		 */
		hydrate(profile: ProfileData['user'] | null, permissions: ProfileData['permissions']) {
			user = profile ? { ...profile, permissions } : null;
			initializing = false;
		},
		/**
		 * Re-runs the loads as well as setting the user. The root layout's load
		 * reads only `url.origin`, which SvelteKit does not track, so nothing
		 * re-asks it after a sign-in on its own; the (site) layout then hydrated
		 * its stale `user: null` over this session, and the reader looked signed
		 * out until they reloaded.
		 */
		async setSession(authUser: AuthUser) {
			user = authUser;
			initializing = false;
			await invalidateAll();
		},
		async logout() {
			await api.request('profile.auth.logout', {}).safe();
			user = null;
			// Home, not the login form: everything the reader was looking at is
			// still readable without an account, so throwing them at a password
			// field would be inventing a wall where there is none.
			// Every load again, for the reason given on setSession.
			await goto(resolve('/'), { invalidateAll: true });
		}
	};
}

export const authState = createAuthState();
