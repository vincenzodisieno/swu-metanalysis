import { browser } from '$app/environment';
import { afterNavigate, replaceState } from '$app/navigation';
import { page } from '$app/state';

/**
 * How deep into this tab's own history the reader currently is.
 *
 * A "Back to the standings" link that *navigates* to the standings is not the
 * same thing as going back: it pushes a third entry, so the list is drawn fresh
 * at the top - losing the row the reader had scrolled to - and the browser's
 * own back button then returns to the detail they just left. Going back through
 * history keeps all of it, and the scroll memory in scroll-memory.svelte.ts
 * only ever restores on a popstate anyway.
 *
 * What the link cannot do is go back off the app: a page opened from a shared
 * link is the first entry in the tab, and `history.back()` there lands on
 * whatever site the reader came from. So each entry is stamped with its depth,
 * and the link only goes back when there is an entry of ours below it -
 * otherwise it behaves as the plain link to the parent it has always been.
 *
 * Stamped into SvelteKit's page state, which belongs to the history entry and
 * is restored with it: a module counter cannot tell a fresh entry from one
 * being returned to, and sessionStorage is per tab, not per entry.
 */
let depth = $state(0);

/** Whether any entry in this tab has been stamped yet; see below. */
let entered = false;

export function createHistoryDepth() {
	afterNavigate(() => {
		if (!browser) return;

		const stamped = page.state.depth;
		if (stamped !== undefined) {
			// An entry that already carries a number: reached by back, forward or a
			// reload. It keeps the depth it was given.
			depth = stamped;
			return;
		}

		// A fresh entry. The first one this tab shows has nothing of ours below
		// it, whatever the browser's history length says; every later one is one
		// deeper than the entry it was pushed from.
		depth = entered ? depth + 1 : 0;
		entered = true;

		// Depth zero is the default an unstamped entry reads as, so it needs no
		// write - which is just as well: this first afterNavigate fires during
		// hydration, before the router will accept a replaceState at all.
		if (depth === 0) return;

		// Empty url: the current one, unchanged. This only attaches state.
		replaceState('', { ...page.state, depth });
	});
}

/** True once there is an entry of this app's own below the current one. */
export function canGoBack(): boolean {
	return depth > 0;
}
