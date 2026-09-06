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
	return createBreakpoint('(max-width: 639px)');
}

/**
 * Whether the window is wide enough for the sidebar to stand beside the page.
 *
 * The same 1024px Tailwind calls `lg`, and the width below which the app goes
 * back to a top bar and a row of thumb-sized tabs: a column of navigation taking
 * a quarter of a tablet held in portrait is a quarter of the data gone.
 */
export function createRoomy() {
	return createBreakpoint('(min-width: 1024px)');
}

function createBreakpoint(media: string) {
	let matches = $state(false);

	$effect(() => {
		const query = window.matchMedia(media);
		const update = () => (matches = query.matches);
		update();
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});

	return {
		get current() {
			return matches;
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
 * The two pieces of chrome that are still on screen once a box is scrolled to.
 *
 * The header covers the top of whatever is under it for as long as the page is
 * open - but only where there is one: on a wide screen the navigation is a
 * column beside the page, not a bar over it. So its height is published as
 * `--app-top-inset` by whichever chrome is on screen, the same way the bottom
 * bar publishes its own, rather than being a constant here that would be wrong
 * on half the screens.
 *
 * `PAGE_PADDING` is the `py-8` that `<main>` carries, which is what the document
 * keeps below the box; the layout adds the bottom bar's height to it on a phone,
 * so the same number is right on both.
 */
const PAGE_PADDING = 32;

/**
 * The strip of page left showing below a capped box.
 *
 * A box exactly as tall as the room left for it fills the screen, and a screen
 * that is all table is a trap: the wheel is over the table wherever the pointer
 * is, so it scrolls the rows and the page underneath never moves - there is no
 * margin left to grab. Keeping a band of page visible under the box gives the
 * wheel somewhere to land and shows there is more page below it.
 *
 * Also a ceiling on the share of the window a box may take, for the short
 * screens where the band alone would still leave the box filling the view.
 */
const PAGE_PEEK = 88;
const MAX_VIEWPORT_SHARE = 0.78;

/**
 * Caps a scrolling box at one screenful, so it can be read without the page
 * scrolling behind it.
 *
 * The rule is: **as tall as the window, minus what will still be covering it
 * once the reader has scrolled it into view, minus a band of page left showing
 * underneath.** That is the sticky header at the top, the layout's own bottom
 * padding, and PAGE_PEEK - the part that keeps the page scrollable around a box
 * that would otherwise own the whole screen.
 *
 * Deliberately *not* "whatever is left below the box where it currently sits".
 * That was the previous rule and it was wrong twice over. It made the box a
 * function of how tall the header stack above it happened to be - on a phone
 * that stack is a heading, two pickers, a filter bar and a row of sort buttons,
 * which left a list of tournaments 190px of an 844px screen. And, because the
 * page wrapper is `min-h-dvh`, the document's bottom is pinned to the viewport
 * whenever the content is short: measuring the room below the box then made
 * every shrink of the box enlarge the "room below" by the same amount, so the
 * two ratcheted each other down to the floor. Four pages shipped with a table
 * 240px tall and a screen of white space under it.
 *
 * The cost is that the page scrolls by the height of its own header stack. That
 * is one flick, and it buys a table that fills the screen.
 */
export function fitViewport(node: HTMLElement, options: FitOptions = {}) {
	const { enabled = true, min = 240 } = options;
	if (!enabled) return;

	let applied = '';

	function apply() {
		// The bottom tab bar floats over the page, so the viewport is taller than
		// the part of it a box may use. BottomNav publishes its own height rather
		// than this importing a number that would then have to be kept in step.
		const style = getComputedStyle(document.documentElement);
		const inset = Number.parseFloat(style.getPropertyValue('--app-bottom-inset')) || 0;
		const header = Number.parseFloat(style.getPropertyValue('--app-top-inset')) || 0;
		// A box that starts above the header - there is none today - would not
		// have to pay for it, so the header is only ever subtracted once it is
		// actually in the way.
		const top = node.getBoundingClientRect().top + window.scrollY;
		const usable = window.innerHeight - inset;
		const height = Math.max(
			min,
			Math.min(
				usable - Math.min(top, header) - PAGE_PADDING - PAGE_PEEK,
				usable * MAX_VIEWPORT_SHARE
			)
		);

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
