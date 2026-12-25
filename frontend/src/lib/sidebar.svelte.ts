import { browser } from '$app/environment';

/**
 * Whether the side navigation stands open, and which of its groups are unfolded.
 *
 * Remembered across visits, because it is a preference about how somebody wants
 * to work rather than a state of the page: collapsing the column to icons is
 * what a reader does once, on the day they decide the table matters more than
 * the labels, and having to do it again on every page would be the app arguing
 * with them.
 *
 * The groups are separate from the column: folding the column to icons hides
 * the sub-links without forgetting which ones were open, so opening it again
 * puts everything back where it was.
 */
const OPEN_KEY = 'sidebar:open';
const GROUPS_KEY = 'sidebar:groups';

function read<T>(key: string, fallback: T): T {
	if (!browser) return fallback;
	try {
		const stored = localStorage.getItem(key);
		return stored === null ? fallback : (JSON.parse(stored) as T);
	} catch {
		// A browser that refuses storage - a private window, a locked-down
		// profile - gets the default rather than an error: none of this is worth
		// a broken page.
		return fallback;
	}
}

function write(key: string, value: unknown) {
	if (!browser) return;
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		/* see read() */
	}
}

/** The width and the labels follow this attribute in CSS; app.html sets it on load. */
function paint(open: boolean) {
	if (!browser) return;
	if (open) document.documentElement.removeAttribute('data-sidebar');
	else document.documentElement.setAttribute('data-sidebar', 'folded');
}

function createSidebarState() {
	let open = $state(read<boolean>(OPEN_KEY, true));
	let groups = $state(read<string[]>(GROUPS_KEY, []));

	return {
		get open() {
			return open;
		},
		toggle() {
			open = !open;
			paint(open);
			write(OPEN_KEY, open);
		},
		/** Opened by the caller when a collapsed column needs to show a label. */
		show() {
			if (open) return;
			open = true;
			paint(true);
			write(OPEN_KEY, true);
		},
		expanded(key: string) {
			return groups.includes(key);
		},
		toggleGroup(key: string) {
			groups = groups.includes(key) ? groups.filter((item) => item !== key) : [...groups, key];
			write(GROUPS_KEY, groups);
		},
		/** Unfolds the group holding the page being read, without closing others. */
		expand(key: string) {
			if (groups.includes(key)) return;
			groups = [...groups, key];
			write(GROUPS_KEY, groups);
		}
	};
}

export const sidebarState = createSidebarState();
