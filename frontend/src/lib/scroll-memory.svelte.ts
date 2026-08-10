import { browser } from '$app/environment';
import { afterNavigate, beforeNavigate } from '$app/navigation';

/**
 * Puts a table back exactly where it was when you left it for a row's detail.
 *
 * The browser cannot do this on its own here, for two reasons that both have to
 * be answered:
 *
 * - These tables scroll **inside their own box**, not with the window, and
 *   history restoration only ever knew about the window.
 * - The rows arrive after the page does. SvelteKit restores the window scroll
 *   as soon as the route mounts, which on a list is before there is anything to
 *   scroll, so the restored offset is applied to an empty page and lost.
 *
 * The window half is `createPageScrollMemory`, mounted once in the root layout
 * so every page gets it; this half is the box inside a table.
 *
 * Only ever applied on a back or forward navigation. Arriving at a list from
 * the menu should show the top of it, not wherever somebody was last week.
 */

/**
 * Read from `location` rather than from `page.url`.
 *
 * The filter bar writes itself into the address with `replaceState`, which
 * deliberately produces no navigation - so `page.url` still holds the search
 * string from before the filter changed, and a key built on it would file a
 * position under the wrong filters.
 */
function currentPath(): string {
	return browser ? `${location.pathname}${location.search}` : '';
}

export type Saved = {
	top: number;
	left: number;
	/**
	 * Rows loaded when the page was left.
	 *
	 * A virtualised table cannot be scrolled to row 300 while it holds 30, so
	 * the offset is meaningless until at least this many are back.
	 */
	count: number;
	/**
	 * The row that was at the top of the box, where the caller can say.
	 *
	 * A virtualised table sizes itself from an estimated row height and
	 * re-measures rows as they mount, so the same pixel offset lands on a
	 * different row once more of the table has been measured - which is exactly
	 * what a restore causes. The row index survives that; the pixel does not.
	 */
	index: number | null;
	/**
	 * How far into that row the box was cut, so the restore is exact rather than
	 * snapped flush to the row's top edge.
	 */
	offset: number;
};

/** What a component records about where it was, beyond the raw offsets. */
export type ScrollAnchor = { count: number; index: number | null; offset: number };

const PREFIX = 'table-scroll:';

/**
 * sessionStorage rather than history state: it survives the reload that a hard
 * refresh on the detail page causes, and it is per-tab, so two windows on the
 * same list do not fight over one position.
 */
function read(key: string): Saved | null {
	if (!browser) return null;
	try {
		const raw = sessionStorage.getItem(PREFIX + key);
		return raw ? (JSON.parse(raw) as Saved) : null;
	} catch {
		return null;
	}
}

function write(key: string, value: Saved) {
	if (!browser) return;
	try {
		sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
	} catch {
		// A full or disabled store costs the reader their scroll position, which
		// is not worth breaking the page over.
	}
}

export type ScrollMemory = ReturnType<typeof createScrollMemory>;

export function createScrollMemory(discriminator: () => string) {
	// The query string is part of the key: coming back from a detail keeps it,
	// while changing a filter does not - and a position from a different filter
	// would land on a different row.
	const key = () => `${currentPath()}|${discriminator()}`;

	let element: HTMLElement | null = null;
	let anchorOf: () => ScrollAnchor = () => ({ count: 0, index: null, offset: 0 });
	let pending = $state<Saved | null>(null);

	/*
	 * Recorded once, on the way out, rather than on every scroll event.
	 *
	 * Saving continuously looked more robust and was not: tearing the list down
	 * fires more scroll events as the box collapses, and those last few wrote a
	 * position half way up the table over the one the reader actually left.
	 */
	beforeNavigate(() => {
		if (!element) return;
		write(key(), {
			top: element.scrollTop,
			left: element.scrollLeft,
			...anchorOf()
		});
	});

	afterNavigate((navigation) => {
		pending = navigation.type === 'popstate' ? read(key()) : null;
	});

	/** The offset itself, for a table whose rows are all really there. */
	function applyOffset(target: HTMLElement, saved: Saved): boolean {
		const reachable = target.scrollHeight - target.clientHeight;
		if (reachable < saved.top) return false;

		target.scrollTo({ top: saved.top, left: saved.left });
		return true;
	}

	return {
		/** How many rows have to be back before the position means anything. */
		get wantedCount() {
			return pending?.count ?? 0;
		},

		/** Registers the scrolling box, so the exit hook knows what to record. */
		attach(box: HTMLElement, anchor: () => ScrollAnchor) {
			element = box;
			anchorOf = anchor;
			return () => {
				if (element === box) element = null;
			};
		},

		/**
		 * Restores the position as soon as the table can hold it.
		 *
		 * Retried over the next frames rather than attempted once: the rows are in
		 * the DOM a frame before the box has been sized to them, and an offset
		 * applied in between is silently clamped to the shorter height. Gives up
		 * quietly, leaving the reader at the top, which is where they would have
		 * been anyway.
		 *
		 * `restore` lets a virtualised table put itself back by row rather than by
		 * pixel; it returns false while it still cannot.
		 */
		applyWhenReady(
			target: HTMLElement,
			restore: (saved: Saved) => boolean = (saved) => applyOffset(target, saved),
			attempts = 60
		) {
			let frame = 0;
			let left = attempts;

			const tick = () => {
				if (!pending) return;
				if (restore(pending)) {
					pending = null;
					return;
				}
				if (--left <= 0) return;
				frame = requestAnimationFrame(tick);
			};

			frame = requestAnimationFrame(tick);
			return () => cancelAnimationFrame(frame);
		}
	};
}

/**
 * The window's own scroll, for every page, mounted once in the root layout.
 *
 * SvelteKit restores this by itself and gets it right whenever the page is
 * whole by the time it mounts. Ours are not: they fetch in an effect and grow
 * for a second afterwards, so the restore lands on a document that is still
 * one screen tall and is clamped to the top. Re-applying it over the following
 * frames, once the page has the height to hold it, is the whole fix.
 */
export function createPageScrollMemory() {
	const KEY = 'page-scroll:';
	let pending: number | null = null;
	let stop: (() => void) | null = null;

	beforeNavigate(() => {
		if (!browser || window.scrollY === 0) return;
		try {
			sessionStorage.setItem(KEY + currentPath(), String(window.scrollY));
		} catch {
			// See write(): a lost scroll position is not worth an exception.
		}
	});

	afterNavigate((navigation) => {
		stop?.();
		stop = null;
		if (!browser || navigation.type !== 'popstate') return;

		const saved = Number(sessionStorage.getItem(KEY + currentPath()));
		if (!Number.isFinite(saved) || saved <= 0) return;
		pending = saved;

		let frame = 0;
		let attempts = 90;
		const tick = () => {
			const reachable = document.documentElement.scrollHeight - window.innerHeight;
			if (pending !== null && reachable >= pending) {
				window.scrollTo({ top: pending });
				pending = null;
				return;
			}
			if (--attempts <= 0) return;
			frame = requestAnimationFrame(tick);
		};

		frame = requestAnimationFrame(tick);
		stop = () => cancelAnimationFrame(frame);
	});
}
