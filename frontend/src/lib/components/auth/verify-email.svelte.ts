import { goto } from '$app/navigation';
import { resolve } from '$lib/paths';
import { api } from '$lib/services/client';
import { authState } from '$lib/auth.svelte';

export type VerificationState = 'checking' | 'invalid';

/**
 * Spends the link as soon as the page opens.
 *
 * There is nothing to ask the reader here - the mail has already been opened,
 * which is the whole of what this step verifies - so a button to press would
 * only be a second click on the same decision.
 */
export function createEmailVerification(token: string) {
	let state = $state<VerificationState>('checking');

	async function run() {
		const [result, error] = await api.request('auth.auth.verify_email', { body: { token } }).safe();

		if (error) {
			state = 'invalid';
			return;
		}

		// The confirmation issued a session cookie, so there is nothing left to
		// prove at a login form.
		await authState.setSession({ ...result.data.user, permissions: result.data.permissions });
		await goto(resolve('/meta'));
	}

	run();

	return {
		get state() {
			return state;
		}
	};
}
