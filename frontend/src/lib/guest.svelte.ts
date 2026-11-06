import { api } from '$lib/services/client';
import { authState } from '$lib/auth.svelte';
import { m } from '$lib/paraglide/messages';
import { toastState } from '$lib/toast.svelte';

/**
 * The account with no credential, for someone who wants to try the one thing
 * that needs one.
 *
 * It used to sit on the login page, as a third way in beside signing in and
 * signing up. That made sense when reading required an account; it does not
 * now that it does not. Nobody needs to be let in to look around any more, so
 * what is left is the narrower case it was always better at: a reader who has
 * found the one control that writes something down and would rather not fill
 * in a form to see what it does.
 *
 * So it is raised where that control is, not in front of the site - and it does
 * not navigate. Whoever presses it stays on the card they were looking at, with
 * the control now working.
 */
function createGuestState() {
	let entering = $state(false);
	let lastPrompt = 0;

	return {
		/** True while the session is being opened; the button that raised it waits. */
		get entering() {
			return entering;
		},

		/** Called by the API client when a write comes back refused. */
		blocked() {
			// A page that fires three requests at once would otherwise stack three
			// identical toasts; the reader needs to be told once.
			const now = Date.now();
			if (now - lastPrompt < 3000) return;
			lastPrompt = now;

			toastState.error(m.guest_blocked());
		},

		async enter() {
			if (entering) return;
			entering = true;
			const [result, error] = await api.request('auth.auth.guest', {}).safe();
			entering = false;
			if (error) {
				toastState.error(m.common_error_generic());
				return;
			}

			await authState.setSession({ ...result.data.user, permissions: result.data.permissions });
		}
	};
}

export const guestState = createGuestState();
