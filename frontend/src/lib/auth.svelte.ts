import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { authService } from '$lib/services/auth.service';
import { getToken, setToken, clearToken } from '$lib/services/token';
import type { Registry } from '$api-registry/schema';

type ProfileData = Registry['profile.auth.profile']['types']['response']['data'];
export type AuthUser = ProfileData['user'] & { permissions: ProfileData['permissions'] };

function createAuthState() {
	let user = $state<AuthUser | null>(null);
	let initializing = $state(true);

	async function loadUser() {
		if (!getToken()) {
			initializing = false;
			return;
		}

		const [result, error] = await authService.profile();
		if (error) {
			clearToken();
			user = null;
		} else {
			user = { ...result.data.user, permissions: result.data.permissions };
		}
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
		setSession(token: string, authUser: AuthUser) {
			setToken(token);
			user = authUser;
		},
		async logout() {
			await authService.logout();
			clearToken();
			user = null;
			await goto(resolve('/login'));
		}
	};
}

export const authState = createAuthState();
