/**
 * Whether the layout is on the narrow side of Tailwind's `sm` breakpoint.
 *
 * For the handful of places where a phone needs a different *structure*, not
 * different styling: a table swapped for a list of cards, a matrix swapped for
 * one deck's row. Everything else stays a CSS breakpoint, which costs nothing
 * and needs no JavaScript to be right.
 *
 * Not `MediaQuery` from svelte/reactivity: its constructor calls
 * `window.matchMedia` directly, so holding one at module scope throws during
 * SSR. This subscribes inside an effect, which never runs on the server.
 */
export function createCompact() {
	let compact = $state(false);

	$effect(() => {
		const query = window.matchMedia('(max-width: 639px)');
		const update = () => (compact = query.matches);
		update();
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});

	return {
		get current() {
			return compact;
		}
	};
}

interface FitOptions {
	/**
	 * Off for the tables that are not the last thing on their page. An action
	 * cannot be applied conditionally, so the condition comes in as a parameter.
	 */
	enabled?: boolean;
	/** Room left under the box, for whatever the page puts after it. */
	gap?: number;
	/** Never smaller than this, however little room is left. */
	min?: number;
}

/**
 * Caps a scrolling box at the room actually left below it on screen.
 *
 * The pages that scroll a table inside a box used to subtract a constant -
 * `calc(100dvh - 24rem)` - measured against the desktop header stack. On a
 * 390px viewport that stack is much taller: the filter bar wraps to one
 * column, headings run to two lines, the archetype pickers stop sharing a row.
 * So the box ran past the bottom of the screen and the reader got two
 * scrollbars for one axis - the page scrolled, and the table scrolled inside
 * it, each swallowing the other's flicks.
 *
 * Measured from the box's position in the *document*, not in the viewport, so
 * the answer does not change as the page scrolls: a max-height recomputed on
 * every scroll event grows and shrinks the box under the reader's finger.
 */
export function fitViewport(node: HTMLElement, options: FitOptions = {}) {
	const { enabled = true, gap = 16, min = 240 } = options;
	if (!enabled) return;

	let applied = '';

	function apply() {
		const top = node.getBoundingClientRect().top + window.scrollY;
		// The bottom tab bar floats over the page, so the viewport is taller than
		// the part of it a box may use. BottomNav publishes its own height rather
		// than this importing a number that would then have to be kept in step.
		const inset =
			Number.parseFloat(
				getComputedStyle(document.documentElement).getPropertyValue('--app-bottom-inset')
			) || 0;
		const height = Math.max(window.innerHeight - top - gap - inset, min);
		const next = `${Math.round(height)}px`;
		// Guarded because the observer below watches an ancestor whose height
		// this write can change: without it the two chase each other.
		if (next === applied) return;
		applied = next;
		node.style.maxHeight = next;
	}

	apply();

	// The body rather than the node: what moves the box down the page is the
	// content above it - a filter panel opening, a chart finishing its layout -
	// and none of that resizes the box itself.
	const observer = new ResizeObserver(apply);
	observer.observe(document.body);
	window.addEventListener('resize', apply);

	return {
		destroy() {
			observer.disconnect();
			window.removeEventListener('resize', apply);
		}
	};
}
