import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { api } from '$lib/services/client';
import type { Registry } from '$api-registry/schema';

type ProfileData = Registry['profile.auth.profile']['types']['response']['data'];
export type AuthUser = ProfileData['user'] & { permissions: ProfileData['permissions'] };

function createAuthState() {
	let user = $state<AuthUser | null>(null);
	let initializing = $state(true);

	async function loadUser() {
		const [result, error] = await api.request('profile.auth.profile', {}).safe();
		user = error ? null : { ...result.data.user, permissions: result.data.permissions };
		initializing = false;
	}

	if (browser) loadUser();

	return {
		get user() {
			return user;
		},
		get isAuthenticated() {
			return user !== null;
		},
		get initializing() {
			return initializing;
		},
		setSession(authUser: AuthUser) {
			user = authUser;
			initializing = false;
		},
		async logout() {
			await api.request('profile.auth.logout', {}).safe();
			user = null;
			await goto(resolve('/login'));
		}
	};
}

export const authState = createAuthState();
