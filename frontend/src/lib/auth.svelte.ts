import { browser } from '$app/environment';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { authService } from '$lib/services/auth.service';
import type { Registry } from '$api-registry/schema';

type ProfileData = Registry['profile.auth.profile']['types']['response']['data'];
export type AuthUser = ProfileData['user'] & { permissions: ProfileData['permissions'] };

function createAuthState() {
	let user = $state<AuthUser | null>(null);
	let initializing = $state(true);

	async function loadUser() {
		// No client-readable token to check anymore (httpOnly cookie) - just
		// ask the backend. A logged-out visitor gets a 401 here, which is
		// the same request they'd make anyway to find that out.
		const [result, error] = await authService.profile();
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
			await authService.logout();
			user = null;
			await goto(resolve('/login'));
		}
	};
}

export const authState = createAuthState();
