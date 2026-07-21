import { api } from './client';

/**
 * All auth API calls in one place - routes/types come straight from the
 * backend's Tuyau registry, nothing hand-declared. Anything that needs to
 * talk to these endpoints (state files, pages) goes through this service
 * rather than calling `api.request(...)` directly.
 */
export const authService = {
	signup(body: {
		fullName: string | null;
		email: string;
		password: string;
		passwordConfirmation: string;
	}) {
		return api.request('auth.auth.signup', { body }).safe();
	},

	login(body: { email: string; password: string }) {
		return api.request('auth.auth.login', { body }).safe();
	},

	logout() {
		return api.request('profile.auth.logout', {}).safe();
	},

	profile() {
		return api.request('profile.auth.profile', {}).safe();
	}
};
