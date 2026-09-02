import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { m } from '$lib/paraglide/messages';
import { toastState } from '$lib/toast.svelte';

/**
 * What happens when somebody looking around tries to change something.
 *
 * A state rather than a plain toast call so the client can reach it without
 * importing the toast store into the fetch layer, and so the same prompt can be
 * raised by a page that knows in advance the reader cannot act - a disabled
 * button that explains itself beats one that silently does nothing.
 */
function createGuestState() {
	let lastPrompt = 0;

	return {
		/** Called by the API client when a write comes back refused. */
		blocked() {
			// A page that fires three requests at once would otherwise stack three
			// identical toasts; the reader needs to be told once.
			const now = Date.now();
			if (now - lastPrompt < 3000) return;
			lastPrompt = now;

			toastState.error(m.guest_blocked());
		},
		async register() {
			await goto(resolve('/signup'));
		}
	};
}

export const guestState = createGuestState();
