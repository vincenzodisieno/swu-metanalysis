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

/**
 * Reveals a long list a batch at a time as the reader reaches the end of it.
 *
 * For the reports that arrive whole - the meta table is one row per archetype,
 * the trend is one card per archetype, and both come back in a single response.
 * Nothing here fetches: what it paces is the *rendering*. A format with three
 * hundred archetypes is three hundred cards of card art, and a phone asked to
 * mount all of them at once spends several seconds doing it and then scrolls
 * badly for as long as the page is open.
 *
 * Not the virtualiser the paged tables use: that needs a scrolling box of its
 * own to know which rows exist, and these lists deliberately run down the page.
 */
export function createReveal(pageSize: number) {
	let shown = $state(pageSize);

	return {
		get count() {
			return shown;
		},
		/** Called when the list underneath changes, so the next one starts short again. */
		reset() {
			shown = pageSize;
		},
		/** Put on an element after the last item; reaching it reveals the next batch. */
		sentinel(node: HTMLElement, total: () => number) {
			const observer = new IntersectionObserver((entries) => {
				if (entries[0].isIntersecting && shown < total()) shown += pageSize;
			});
			observer.observe(node);
			return { destroy: () => observer.disconnect() };
		}
	};
}

interface FitOptions {
	/**
	 * Off for the tables that are not the last thing on their page. An action
	 * cannot be applied conditionally, so the condition comes in as a parameter.
	 */
	enabled?: boolean;
	/** Never smaller than this, however little room is left. */
	min?: number;
}

/**
 * On a phone, the least of the usable screen a scrolling box may be cut down to.
 *
 * Everything above the box counts against it, and on a phone that stack is
 * enormous: the decklist page puts a heading, two pickers, a filter bar and a
 * row of sort buttons over its list, which left the list itself 190px of an
 * 844px screen - three rows, with half the window empty underneath. Below this
 * fraction the box stops shrinking and the page scrolls instead, which costs
 * one flick and buys back most of the screen.
 *
 * Phones only, and deliberately so. On a desktop the stack above a box is a
 * heading and a folded filter bar, the natural fit is most of the window
 * already, and raising it past that would make a page that fits exactly start
 * scrolling for nothing.
 */
const COMPACT_QUERY = '(max-width: 639px)';
const MIN_VIEWPORT_SHARE = 0.65;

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
	const { enabled = true, min = 240 } = options;
	if (!enabled) return;

	let applied = '';

	function apply() {
		const box = node.getBoundingClientRect();
		const top = box.top + window.scrollY;
		/*
		 * What the document keeps below the box: the layout's own bottom padding,
		 * plus anything the page draws after it - the deck page puts a matchup
		 * card there.
		 *
		 * Measured rather than declared. This used to be a constant each caller
		 * passed, and the default was 16px against a layout that pads by 32, so
		 * every page whose whole point was to fit inside the window overshot it by
		 * the difference and grew a few pixels of scroll - just enough to make the
		 * page twitch and not enough to see why.
		 *
		 * Both boxes are viewport-relative, so the difference is unaffected by
		 * scrolling, and it does not move when this box does: shrinking the box
		 * moves the document's bottom up by exactly as much.
		 */
		const tail = Math.max(0, document.body.getBoundingClientRect().bottom - box.bottom);
		// The bottom tab bar floats over the page, so the viewport is taller than
		// the part of it a box may use. BottomNav publishes its own height rather
		// than this importing a number that would then have to be kept in step.
		const inset =
			Number.parseFloat(
				getComputedStyle(document.documentElement).getPropertyValue('--app-bottom-inset')
			) || 0;
		const usable = window.innerHeight - inset;
		const floor = window.matchMedia(COMPACT_QUERY).matches
			? Math.max(min, Math.round(usable * MIN_VIEWPORT_SHARE))
			: min;
		const height = Math.max(usable - top - tail, floor);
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
